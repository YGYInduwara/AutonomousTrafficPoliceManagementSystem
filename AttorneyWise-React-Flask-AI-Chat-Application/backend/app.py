from flask import Flask, jsonify, request, redirect, url_for, session, make_response
from flask_pymongo import PyMongo
from flask_bcrypt import Bcrypt
from bson import ObjectId
import os
from flask_cors import CORS, cross_origin
from flask_session import Session
import jwt
import datetime
import requests
from dotenv import load_dotenv
from gtts import gTTS
from io import BytesIO

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "http://localhost:3000"}})
load_dotenv()

app.secret_key = os.urandom(24)
app.config['SESSION_TYPE'] = 'filesystem'
app.config['WTF_CSRF_ENABLED'] = False
app.config['MONGO_URI'] = os.environ.get(
    'MONGODB_URI',
    'mongodb://localhost:27017/AttorneyWise'
)
Session(app)
bcrypt = Bcrypt(app)
mongo = PyMongo(app)

# ── Flan-T5 loaded once at startup ────────────────────────────────────────────
_flan_tokenizer = None
_flan_model = None

def _get_flan():
    global _flan_tokenizer, _flan_model
    if _flan_tokenizer is None:
        from transformers import T5Tokenizer, T5ForConditionalGeneration
        print("Loading Flan-T5 model...")
        _flan_tokenizer = T5Tokenizer.from_pretrained("google/flan-t5-base")
        _flan_model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")
        _flan_model.eval()
        print("Flan-T5 loaded.")
    return _flan_tokenizer, _flan_model


def _flan_generate(prompt: str, max_new_tokens: int = 200) -> str:
    import torch
    tokenizer, model = _get_flan()
    inputs = tokenizer(prompt, return_tensors="pt", max_length=512, truncation=True, padding=True)
    with torch.no_grad():
        outputs = model.generate(
            inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=max_new_tokens,
            num_beams=4,
            early_stopping=True,
            no_repeat_ngram_size=3,
            repetition_penalty=1.5,
        )
    return tokenizer.decode(outputs[0], skip_special_tokens=True).strip()


def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    return response

app.after_request(add_cors_headers)


def generate_token(user):
    expiry = datetime.datetime.utcnow() + datetime.timedelta(hours=1)
    payload = {'user_id': str(user['_id']), 'exp': expiry}
    return jwt.encode(payload, app.secret_key, algorithm='HS256')


@app.route('/')
def index():
    return jsonify({'message': 'Welcome to AttorneyWise!'})


@app.route('/api/login', methods=['POST'])
@cross_origin()
def login_api():
    data = request.json
    email = data.get('email')
    password = data.get('password')

    user = mongo.db.users.find_one({'email': email})
    if user and bcrypt.check_password_hash(user['password'], password):
        session['user_id'] = str(user['_id'])
        token = generate_token(user)
        response = jsonify({
            'message': 'Login successful',
            'firstName': user['first_name'],
            'lastName': user['last_name'],
        })
        response.set_cookie('token', token, httponly=True)
        return response, 200
    return jsonify({'error': 'Invalid email or password'}), 401


@app.route('/login', methods=['POST'])
def login():
    username = request.json.get('username')
    secret = request.json.get('secret')

    response = requests.get(
        'https://api.chatengine.io/users/me/',
        headers={
            'Project-ID': os.environ['CHAT_ENGINE_PROJECT_ID'],
            'User-Name': username,
            'User-Secret': secret,
        }
    )
    if response.status_code == 200:
        return response.json(), 200
    elif response.status_code == 404:
        return jsonify({'error': 'User not found'}), 404
    elif response.status_code == 401:
        return jsonify({'error': 'Invalid username or secret'}), 401
    return jsonify({'error': 'An error occurred while processing your request'}), response.status_code


@app.route('/api/logout', methods=['POST'])
@cross_origin()
def logout_api():
    session.clear()
    response = make_response(jsonify({'message': 'Logout successful'}), 200)
    response.set_cookie('token', '', expires=0)
    return response


@app.route('/dashboard')
def dashboard():
    user_id = session.get('user_id')
    if user_id:
        return jsonify({'message': 'Welcome to the dashboard!'})
    return redirect(url_for('login_api'))


@app.route('/api/user/profile', methods=['GET'])
@cross_origin()
def get_user_profile():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Unauthorized access. Please log in.'}), 401
    user = mongo.db.users.find_one({'_id': ObjectId(user_id)})
    if user:
        return jsonify(user), 200
    return jsonify({'error': 'User not found'}), 404


@app.route('/api/user/profile', methods=['PUT'])
@cross_origin()
def update_user_profile():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'User not logged in'}), 401
    data = request.get_json()
    result = mongo.db.users.update_one({'_id': ObjectId(user_id)}, {'$set': data})
    if result.modified_count > 0:
        return jsonify({'message': 'Profile updated successfully'}), 200
    return jsonify({'error': 'Failed to update profile'}), 400


@app.route('/api/summarize', methods=['POST'])
def text_summarize():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'Text data not provided'}), 400

        text = data['text'].strip()[:1200]
        prompt = (
            f"Summarize the key points of this conversation between a citizen, "
            f"a lawyer, and an AI legal assistant about a traffic fine case:\n\n{text}"
        )
        summary = _flan_generate(prompt, max_new_tokens=250)
        return jsonify({'summary': summary}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/generate-reply', methods=['POST'])
@cross_origin()
def generate_reply():
    try:
        data = request.get_json()
        if not data or 'context' not in data or not data['context'].strip():
            return jsonify({'error': 'context field is required'}), 400

        context = data['context'].strip()
        prompt = (
            f"You are a traffic law attorney in Sri Lanka. Write a professional legal reply "
            f"to the following client message about a traffic fine case:\n\n{context[:400]}\n\nAttorney reply:"
        )
        reply = _flan_generate(prompt, max_new_tokens=160)

        if not reply:
            reply = "Thank you for reaching out. I will review your case details and provide guidance shortly."

        return jsonify({'reply': reply}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/tts', methods=['POST'])
def text_to_speech():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'Text data not provided'}), 400

        text = data['text'].strip()
        lang = data.get('language', 'en')

        if lang == 'si':
            replacements = {
                "25000": "විසි පන් දහසක්", "25,000": "විසි පන් දහසක්",
                "3000": "තුන් දහසක්", "3,000": "තුන් දහසක්",
                "5000": "පන් දහසක්", "5,000": "පන් දහසක්",
                "10000": "දස දහසක්", "10,000": "දස දහසක්",
                "20000": "විසි දහසක්", "20,000": "විසි දහසක්",
                "30000": "තිස් දහසක්", "30,000": "තිස් දහසක්",
                "50000": "පනස් දහසක්", "50,000": "පනස් දහසක්",
                "1000": "දහසක්", "1,000": "දහසක්",
                "15000": "පහළොස් දහසක්", "15,000": "පහළොස් දහසක්",
                "2000": "දෙදහසක්", "2,000": "දෙදහසක්",
                "1500": "එක් දහස් පන්සියයක්", "1,500": "එක් දහස් පන්සියයක්",
                "14": "දාහතරක්",
            }
            for num_str in sorted(replacements.keys(), key=len, reverse=True):
                text = text.replace(num_str, replacements[num_str])

        tts = gTTS(text=text, lang=lang)
        audio_bytes = BytesIO()
        tts.write_to_fp(audio_bytes)
        return audio_bytes.getvalue(), 200, {'Content-Type': 'audio/mpeg'}

    except Exception as e:
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5001)
