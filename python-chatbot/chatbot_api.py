from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import re

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000"])

# Load the trained chatbot brain
try:
    with open('chatbot_brain.pkl', 'rb') as f:
        data = pickle.load(f)
    data_embeddings = data['embeddings']
    df = data['df']

    from sentence_transformers import SentenceTransformer, util
    model = SentenceTransformer('all-MiniLM-L6-v2')
    print(f"AI Brain loaded successfully with {len(df)} rows!")
    brain_loaded = True
except Exception as e:
    print(f"Error loading chatbot brain: {e}")
    brain_loaded = False

# Initialize translator once at startup
translator_instance = None
try:
    from googletrans import Translator
    translator_instance = Translator()
except Exception:
    print("Warning: googletrans not available. Translation features disabled.")


# ── Singlish / colloquial → English mapping (comprehensive) ──
SINGLISH_MAP = {
    # License related
    r"\blyson\b|\blaisan\b|\blicen\b|\bbalapathraya\b|\blaisen\b|\blisen\b|\blaisn\b|\blicense\b|\bbalapathara\b|\bbala\s*pathra\b": "license",
    r"\bdriving\s*licence\b|\bdriving\s*license\b|\briya\s*duru\s*balapatraya\b|\bdriving\s*lisn\b": "driving license",
    # Drunk driving
    r"\bbeela\b|\bbeebath\b|\bbiwa\b|\bmathpan\b|\bbibba\b|\bbib+a\b|\bmadhyapan\b|\bdrunk\b|\bbonna\b|\bbee\s*la\b|\bmadyasara\b": "drunk driving",
    # Fine / penalty
    r"\bdada\b|\bdadaya\b|\bmuda\b|\bdandanaya\b|\bdandan\b|\bdand\b|\bfain\b|\bdada\s*eka\b": "fine penalty",
    # Without / no
    r"\bnathiwa\b|\bnathuwa\b|\bnathi\b|\bnethiwa\b|\bnethuw\b|\bna\s*thiwa\b": "without",
    # Helmet
    r"\bhismala\b|\bhelmata\b|\bhelmeta\b|\bhelmet\s*eka\b|\bhelmaya\b": "helmet",
    # Lane / line
    r"\bkaha\s*iri\b|\biri\b|\birak\b|\blane\s*eka\b|\bmarga\s*teeraya\b": "lane violation",
    # Rules / laws
    r"\bneethi\b|\bnithi\b|\bnithiya\b|\brules\b|\bneethiya\b|\bneethi\s*reethi\b|\bneethipotha\b": "traffic laws",
    # Speed
    r"\bspeed\b|\bspeedeka\b|\bwega\b|\bivara\b|\bivarin\b|\bhari\s*wega\b|\bspeed\s*eka\b": "speeding",
    # Parking
    r"\bparking\b|\bpark\s*karanawa\b|\bpark\s*eka\b|\bnawathwanawa\b": "parking violation",
    # Signal / traffic light
    r"\bsignal\b|\blight\b|\btraffic\s*light\b|\brathapaha\b|\brath\b|\bpahana\b": "traffic signal",
    # Seatbelt
    r"\bseatbelt\b|\bbelt\b|\bpattiya\b|\bsheet\s*belt\b|\bseat\s*belt\s*eka\b": "seat belt",
    # Overtake
    r"\bovertake\b|\bpasse\b|\bpasskaranawa\b|\bathinbas\b|\bathin\s*bas\b|\bovartake\b": "overtaking",
    # Insurance
    r"\binsurance\b|\brakshanaya\b|\binshurans\b|\binsurance\s*eka\b|\braksana\b": "insurance",
    # Revenue license
    r"\brevenue\b|\brevenue\s*license\b|\bradha\b|\bradhawa\b|\brevniu\b": "revenue license",
    # Phone / mobile
    r"\bphone\b|\bmobile\b|\bphone\s*eka\b|\bdurakathana\b|\bduraka\b|\bfone\b": "using mobile phone while driving",
    # Accident
    r"\baccident\b|\baksident\b|\bhadisi\b|\bhadisiya\b|\baksi\b": "accident",
    # Vehicle
    r"\bvehicle\b|\bwahana\b|\bwahanaya\b|\bcar\s*eka\b|\bbike\s*eka\b|\bbas\s*eka\b|\blorry\b": "vehicle",
    # Police
    r"\bpolice\b|\bpolisiya\b|\bpolis\b|\bpolisiyata\b": "police",
    # Road
    r"\broad\b|\bpara\b|\bpaarai\b|\bmarga\b|\bmargaya\b": "road",
}

# Sinhala greeting words
GREETING_WORDS = [
    'hi', 'hello', 'hey', 'kohomada', 'kohomade', 'ayubowan',
    '\u0dcf\u0dba\u0dd4\u0db6\u0ddd\u0dc0\u0db1\u0dca',  # ආයුබෝවන්
    'aybowan', 'ayo', 'halo', 'machan', 'machang',
]

# Singlish indicator words (to detect language)
SINGLISH_INDICATORS = [
    'eka', 'karanawa', 'kiyanawa', 'tiyenawa', 'wenawa', 'wela',
    'nathi', 'beela', 'dada', 'mokada', 'kohomada', 'monawada',
    'nathuwa', 'naththam', 'ethakota', 'e', 'me', 'oya', 'mama',
    'api', 'mokak', 'keeyada', 'kochchara', 'hadata', 'bada',
]


def detect_language(text):
    """Detect if text is Sinhala Unicode, Singlish, or English."""
    # Check for Sinhala Unicode characters (U+0D80 - U+0DFF)
    sinhala_chars = sum(1 for c in text if '\u0d80' <= c <= '\u0dff')
    if sinhala_chars > 0:
        return 'sinhala'

    lower = text.lower()
    # Check for Singlish indicators
    singlish_score = sum(1 for w in SINGLISH_INDICATORS if w in lower.split())
    # Check if any Singlish mapping matches
    for pattern in SINGLISH_MAP:
        if re.search(pattern, lower):
            singlish_score += 2

    if singlish_score >= 1:
        return 'singlish'

    return 'english'


def fix_query(text):
    """Convert Singlish/colloquial words to proper English legal terms."""
    text = text.lower()
    for pattern, replacement in SINGLISH_MAP.items():
        text = re.sub(pattern, replacement, text)
    return text


def translate_to_english(text):
    """Translate text to English using googletrans."""
    if not translator_instance:
        return text
    try:
        result = translator_instance.translate(text, dest='en')
        return result.text
    except Exception:
        return text


def translate_to_sinhala(text):
    """Translate text to Sinhala using googletrans."""
    if not translator_instance:
        return text
    try:
        result = translator_instance.translate(text, dest='si')
        return result.text
    except Exception:
        return text


def get_chat_response(user_text):
    if not brain_loaded:
        return "Chatbot brain is not loaded. Please check the server logs."

    try:
        from sentence_transformers import util

        user_text = user_text.strip()
        if not user_text:
            return "Please enter a message."

        # Detect language
        lang = detect_language(user_text)

        # Handle greetings
        if user_text.lower().strip().rstrip('!?.') in GREETING_WORDS:
            if lang == 'sinhala':
                return "\u0dcf\u0dba\u0dd4\u0db6\u0ddd\u0dc0\u0db1\u0dca! \u0db8\u0db8 \u0dbb\u0dae\u0dc0\u0dcf\u0dc4\u0db1 \u0db4\u0ddc\u0dbd\u0dd2\u0dc3\u0dca AI \u0dc3\u0dc4\u0dcf\u0dba\u0d9a. \u0db1\u0dd3\u0dad\u0dd2 \u0dc3\u0dc4 \u0daf\u0da9 \u0db8\u0dd4\u0daf\u0dbd\u0dca \u0d9c\u0dd0\u0db1 \u0dc0\u0dd2\u0db8\u0dc3\u0db1\u0dca\u0db1."
            elif lang == 'singlish':
                return "Ayubowan! Mama traffic police AI assistant. Neethi saha dada mudal gaena prasnayak ahanna."
            else:
                return "Hello! I am the Traffic Police AI Assistant. Ask me about traffic laws, fines, and penalties in Sri Lanka."

        # Split multiple queries
        queries = re.split(r'\band\b|\bha\b|,|\+|\bsaha\b|\bsahaa\b', user_text.lower())
        all_results = []
        seen_laws = set()

        for q in queries:
            q = q.strip()
            if not q:
                continue

            # Step 1: Fix Singlish to English
            processed_q = fix_query(q)

            # Step 2: If Sinhala unicode, translate to English
            if lang == 'sinhala':
                search_query = translate_to_english(q)
            elif lang == 'singlish':
                search_query = processed_q
                # Also try translation as fallback
                translated = translate_to_english(processed_q)
                if translated and translated != processed_q:
                    search_query = translated
            else:
                search_query = processed_q

            query_embedding = model.encode(search_query, convert_to_tensor=True)
            hits = util.semantic_search(query_embedding, data_embeddings, top_k=10)

            for hit in hits[0]:
                if hit['score'] > 0.30:
                    res = df.iloc[hit['corpus_id']]
                    law_identity = f"{res['violation_type']}_{res['penalty']}".strip().lower()

                    if law_identity not in seen_laws:
                        info = (
                            f"Law: {res['violation_type']}\n"
                            f"Fine: {res['penalty']}\n"
                            f"Details: {res['description']}"
                        )
                        all_results.append(info)
                        seen_laws.add(law_identity)

        if not all_results:
            if lang == 'sinhala':
                return "\u0dc3\u0db8\u0dcf\u0dc0\u0db1\u0dca\u0db1, \u0d94\u0db6 \u0dc0\u0dd2\u0db8\u0dc3\u0dd6 \u0d9a\u0dbb\u0dd4\u0dab\u0da7 \u0d85\u0daf\u0dcf\u0dc5 \u0db1\u0dd3\u0dad\u0dd2\u0db8\u0dba \u0dad\u0ddc\u0dbb\u0dad\u0dd4\u0dbb\u0dd4\u0d9a\u0dca \u0d85\u0db4\u0d9c\u0dda \u0daf\u0dad\u0dca\u0dad \u0db4\u0daf\u0dca\u0db0\u0dad\u0dd2\u0dba\u0dda \u0dc4\u0db8\u0dd4 \u0dc0\u0dd6\u0dba\u0dda \u0db1\u0dd0\u0dad."
            elif lang == 'singlish':
                return "Samawenna, oba wimasoo karunata adala neethimaya thorathuruk apge data system eke hamu wuye netha."
            return "Sorry, no relevant legal information was found for your query in our database."

        separator = "\n\n" + "\u2501" * 25 + "\n\n"
        combined = separator + separator.join(all_results)

        # Respond in same language as input
        if lang == 'sinhala':
            return translate_to_sinhala(combined)
        # For Singlish and English, return in English
        return combined

    except Exception as e:
        print(f"Chat error: {e}")
        return "A system error occurred. Please try again."


@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.get_json()
    if not data or 'message' not in data:
        return jsonify({"error": "No message provided"}), 400
    user_msg = data['message']
    reply = get_chat_response(user_msg)
    return jsonify({"reply": reply})


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok",
        "brain_loaded": brain_loaded,
        "rows": len(df) if brain_loaded else 0,
    })


if __name__ == '__main__':
    print("Starting Chatbot API server on port 5001...")
    app.run(host='0.0.0.0', port=5001, debug=False, threaded=True)
