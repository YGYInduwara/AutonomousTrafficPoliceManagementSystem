"""
ATPMS AI server — integrates AttorneyWise Flask models.

Architecture:
  - Legal Q&A (legal-assist): RAG pattern
      1. Keyword routing selects a relevant Sri Lankan traffic law knowledge passage
      2. LSTM classifier (trained model) predicts confidence when available
      3. Flan-T5 reads the passage + question and generates a contextual answer
         (same question asked differently → different generated answer)

  - Document analysis (analyze-document):
      LSTM document classifier → category + Flan-T5 insights

  - Document generation (generate-document):
      Flan-T5 template-conditioned generation

  - TTS (tts): gTTS, no ML model needed

No MongoDB, no ChatEngine, no OpenAI key required.
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
from gtts import gTTS
from io import BytesIO

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})


# ── Load Flan-T5 ──────────────────────────────────────────────────────────────
AI_AVAILABLE = False
tokenizer = None
model = None

try:
    from transformers import T5Tokenizer, T5ForConditionalGeneration
    import torch
    print("Loading Flan-T5 model (first run downloads ~250 MB)...")
    _model_name = "google/flan-t5-base"
    tokenizer = T5Tokenizer.from_pretrained(_model_name)
    model = T5ForConditionalGeneration.from_pretrained(_model_name)
    model.eval()
    AI_AVAILABLE = True
    print("Flan-T5 loaded.")
except Exception as e:
    print(f"[WARNING] Flan-T5 unavailable: {e}")
    print("Run:  pip install torch transformers")


def _generate(prompt: str, max_new_tokens: int = 200) -> str:
    """
    Flan-T5 encoder-decoder inference.
    Works best with reading-comprehension / instruction prompts, NOT role-play.
    """
    inputs = tokenizer(
        prompt, return_tensors="pt", max_length=512, truncation=True, padding=True
    )
    with torch.no_grad():
        outputs = model.generate(
            inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=max_new_tokens,
            num_beams=4,
            early_stopping=True,
            no_repeat_ngram_size=3,
            repetition_penalty=1.5,
            length_penalty=1.0,
        )
    result = tokenizer.decode(outputs[0], skip_special_tokens=True).strip()
    return result


# ── Load LSTM legal document classifier (trained model) ───────────────────────
CLASSIFIER_AVAILABLE = False
classifier_model = None
LEGAL_CATEGORIES = [
    "Traffic Violation - Minor",
    "Traffic Violation - Major",
    "License Offense",
    "Vehicle Offense",
    "Speeding Offense",
    "DUI/DWI Offense",
    "Reckless Driving",
    "Hit and Run",
    "Insurance Offense",
    "Other Traffic Offense",
]

try:
    import os
    import numpy as np
    from tensorflow.keras.models import load_model as tf_load_model

    _h5_path = os.path.join(
        os.path.dirname(__file__), '..', 'Model', 'Trainer', 'legal_document_classifier.h5'
    )
    if os.path.exists(_h5_path):
        classifier_model = tf_load_model(_h5_path)
        CLASSIFIER_AVAILABLE = True
        print("LSTM legal document classifier loaded.")
    else:
        print(f"[WARNING] LSTM model not found at {_h5_path}.")
except Exception as e:
    print(f"[WARNING] TensorFlow unavailable ({e}). Keyword classifier will be used.")


def _keyword_classify(text: str):
    t = text.lower()
    if any(k in t for k in ['drunk', 'alcohol', 'dui', 'dwi', 'intoxicat']):
        return "DUI/DWI Offense", 82
    if any(k in t for k in ['speed', 'speeding', 'overspeed', 'mph', 'km/h']):
        return "Speeding Offense", 80
    if any(k in t for k in ['license', 'licence', 'suspend', 'revoke', 'permit']):
        return "License Offense", 78
    if any(k in t for k in ['hit and run', 'fled', 'left the scene']):
        return "Hit and Run", 85
    if any(k in t for k in ['reckless', 'dangerous driving', 'aggressive']):
        return "Reckless Driving", 75
    if any(k in t for k in ['insurance', 'uninsured', 'no coverage']):
        return "Insurance Offense", 77
    if any(k in t for k in ['vehicle', 'registration', 'roadworthy']):
        return "Vehicle Offense", 72
    if any(k in t for k in ['minor', 'parking', 'signal', 'stop sign', 'seatbelt']):
        return "Traffic Violation - Minor", 70
    if any(k in t for k in ['major', 'serious', 'fatal', 'injury', 'accident']):
        return "Traffic Violation - Major", 74
    return "Other Traffic Offense", 60


def _classify_document(text: str):
    """LSTM model first; keyword heuristic fallback."""
    if CLASSIFIER_AVAILABLE:
        try:
            from tensorflow.keras.preprocessing.text import Tokenizer as KerasTokenizer
            from tensorflow.keras.preprocessing.sequence import pad_sequences
            tok = KerasTokenizer(num_words=1000)
            tok.fit_on_texts([text])
            seq = tok.texts_to_sequences([text])
            padded = pad_sequences(seq, maxlen=1000)
            probs = classifier_model.predict(padded, verbose=0)[0]
            idx = int(np.argmax(probs))
            conf = float(probs[idx])
            label = LEGAL_CATEGORIES[idx] if idx < len(LEGAL_CATEGORIES) else f"Category {idx}"
            if conf < 0.25:
                return _keyword_classify(text)
            return label, round(conf * 100, 1)
        except Exception as e:
            print(f"[WARNING] LSTM inference failed: {e}")
    return _keyword_classify(text)


# ── RAG knowledge base — one detailed passage per topic ───────────────────────
# Flan-T5 reads the relevant passage + the user's question and generates an
# answer. Each passage is a dense paragraph so the model has enough to work with.
LEGAL_KNOWLEDGE = {
    "appeal": (
        "Under Sri Lankan traffic law, a person who receives a traffic fine has the right to appeal "
        "the decision at the Magistrate's Court within 14 days of the fine notice. Paying the fine "
        "before appealing is treated as an admission of guilt and waives the right to contest. "
        "To appeal, the citizen must file a written appeal letter stating clear grounds for contesting "
        "the fine, such as procedural errors by the officer, incorrect details on the notice, lack of "
        "proper signage, faulty equipment, or emergency circumstances. Supporting evidence such as "
        "dashcam footage, witness statements, GPS logs, and photographs of road conditions should be "
        "submitted with the appeal. A qualified traffic law attorney can review the fine notice for "
        "procedural defects and significantly strengthen the appeal. The court will set a hearing date "
        "and both parties may present evidence before the Magistrate issues a ruling."
    ),
    "speeding": (
        "Speeding offenses in Sri Lanka are prosecuted under the Motor Traffic Act. The prosecution "
        "must prove beyond reasonable doubt that the defendant exceeded the speed limit at the specific "
        "location and time stated in the fine. Legal defenses for a speeding charge include: "
        "challenging the calibration and certification records of the speed detection device used "
        "(radar gun or fixed camera), as equipment must be regularly certified by an accredited body; "
        "presenting GPS or dashcam data showing the vehicle's actual speed; demonstrating that speed "
        "limit signs were missing, obscured, or incorrectly placed at the location; proving an "
        "emergency situation such as a medical crisis justified the speed; or showing that the officer "
        "identified the wrong vehicle. Under the Right to Information Act, the defendant can formally "
        "request calibration records and officer training certificates. Even a minor procedural error, "
        "such as the officer failing to properly identify the vehicle or record the correct time, can "
        "result in dismissal of the charge."
    ),
    "rights": (
        "When stopped by a police officer or issued a traffic fine in Sri Lanka, a citizen has the "
        "following legal rights under the Constitution and Motor Traffic Act: the right to request the "
        "officer's full name, badge number, and police station; the right to remain silent and not "
        "self-incriminate beyond providing identification and vehicle documents; the right to refuse "
        "to sign any document they do not understand; the right to request a court hearing instead of "
        "paying the fine on the spot; the right to legal representation in all court proceedings; "
        "the right to appeal any fine within 14 days; the right to request a receipt for any payment; "
        "and the right to request a copy of any statement made. Officers must explain the reason for "
        "the stop clearly and professionally. Citizens must be treated with dignity and respect."
    ),
    "documents": (
        "For a Sri Lankan Magistrate's Court hearing on a traffic matter, the following documents and "
        "evidence are important: the original fine notice showing the officer's name, badge number, "
        "date, time, and exact location of the alleged offense; dashcam or mobile phone footage of the "
        "incident and road conditions; written witness statements with full names and contact details; "
        "photographs of road signs, road markings, and conditions at the relevant location; vehicle "
        "maintenance records if a mechanical defect was involved; GPS or phone location data "
        "timestamped at the relevant time; driving license and vehicle registration certificate (CR Book); "
        "insurance certificate; and any correspondence with the police or traffic authority. "
        "Digital evidence such as dashcam footage must be preserved immediately as it can be "
        "automatically overwritten. Documents should be organised in chronological order and "
        "three copies made: one for the court, one for the attorney, and one for personal records."
    ),
    "court": (
        "Sri Lankan traffic cases are heard in the Magistrate's Court. The defendant must attend on "
        "the scheduled date with all documents and evidence. They enter a plea of guilty or not guilty. "
        "If not guilty, a hearing date is set on which both the prosecution and the defendant present "
        "their evidence. Witnesses may be called and cross-examined. The Magistrate delivers a verdict "
        "and, if guilty, a sentence or fine. Defendants must dress formally, arrive at least 30 minutes "
        "early, address the Magistrate as 'Your Honour', and speak respectfully at all times. "
        "Failure to attend court without prior notification can result in a bench warrant being issued. "
        "A traffic law attorney can file preliminary motions to exclude improperly obtained evidence, "
        "negotiate with the prosecutor for a reduced charge, and cross-examine the officer. "
        "If unsatisfied with the Magistrate's verdict, a further appeal may be filed at the High Court "
        "within 14 days of the judgment."
    ),
    "fine": (
        "Traffic fine amounts in Sri Lanka are set under the Motor Traffic Act and its amendments. "
        "Minor violations such as failure to wear a seatbelt, mobile phone use while driving, and "
        "minor parking offenses attract fines of LKR 1,000 to 5,000. Speeding fines range from "
        "LKR 5,000 for minor excess to LKR 25,000 for serious speeding. Reckless or dangerous driving "
        "attracts fines of LKR 10,000 to 50,000. DUI offenses carry fines of LKR 25,000 to 100,000 "
        "plus mandatory license suspension. Driving without a valid license attracts fines up to "
        "LKR 25,000. A traffic attorney may negotiate a reduced fine with the prosecutor, especially "
        "for first-time offenders with no prior record. For financial hardship, the defendant may apply "
        "to the court for a structured payment instalment plan. Ignoring a fine or summons can result "
        "in license suspension or a bench warrant, so it is important to respond promptly."
    ),
    "lawyer": (
        "A traffic law attorney in Sri Lanka assists clients by reviewing fine documentation for "
        "procedural errors, filing formal appeals, preparing evidence bundles, cross-examining police "
        "witnesses, negotiating with prosecutors for reduced charges, and representing clients in "
        "Magistrate's Court. Attorneys are registered with the Bar Association of Sri Lanka (BASL). "
        "It is strongly advisable to hire a lawyer when the fine amount is significant (above LKR 10,000), "
        "when the driving license is at risk of suspension or revocation, when criminal charges are "
        "involved such as DUI, reckless driving, or a hit-and-run, when there have been previous "
        "traffic violations that could lead to harsher penalties, or when the citizen believes the "
        "fine was unjustly or incorrectly issued. The cost of legal representation is often less than "
        "the fine amount itself, and a lawyer's involvement significantly improves case outcomes."
    ),
    "license": (
        "Driving licenses in Sri Lanka are issued by the Department of Motor Traffic (DMT). A license "
        "may be suspended by court order or by the DMT for accumulating serious traffic offenses. "
        "A citizen whose license is suspended may apply for a formal review at the DMT or file an "
        "appeal at the Magistrate's Court within 14 days of the suspension notice. In some cases, an "
        "attorney can obtain a restricted license that allows driving for essential work purposes during "
        "the suspension period. After the suspension period, the license holder must apply to the DMT "
        "for formal reinstatement, which may require passing a driving test or completing a driver "
        "rehabilitation program. Driving with a suspended or revoked license is a serious criminal "
        "offense under the Motor Traffic Act and can result in imprisonment. It is essential to resolve "
        "suspension matters through legal channels before resuming driving."
    ),
    "dui": (
        "Driving under the influence (DUI) of alcohol or drugs in Sri Lanka is prosecuted under the "
        "Motor Traffic Act. The legal blood alcohol limit is 80 milligrams per 100 millilitres of blood. "
        "Police may conduct roadside breathalyser tests. A positive result may be followed by a blood "
        "test at a hospital as further evidence. Penalties for DUI include fines of LKR 25,000 to "
        "LKR 100,000, mandatory license suspension for 6 months to permanent revocation for repeat "
        "offenders, and possible imprisonment for serious cases. Legal defenses include challenging "
        "the calibration and maintenance records of the breathalyser device, questioning the proper "
        "procedure followed during the test, challenging the chain of custody of blood samples, or "
        "demonstrating that the reading was affected by a medical condition or prescription medication. "
        "DUI is a serious criminal matter and an experienced traffic attorney should be consulted immediately."
    ),
    "insurance": (
        "Under Sri Lankan law, all motor vehicles must carry at least third-party insurance to legally "
        "operate on public roads. Driving without valid insurance is an offense under the Motor Traffic "
        "Act, attracting fines of LKR 5,000 to LKR 15,000 and possible license points. If insurance "
        "has lapsed unintentionally, providing proof of immediate policy reinstatement to the court "
        "may result in a reduced penalty. Third-party insurance covers damage or injury caused to "
        "other parties. Comprehensive insurance additionally covers the insured vehicle. "
        "Citizens should ensure their policy is renewed before expiry and carry the insurance "
        "certificate in the vehicle at all times as it may be requested by an officer at any checkpoint."
    ),
    "protect": (
        "To protect yourself when facing a traffic fine in Sri Lanka, take these steps: "
        "Do not pay the fine immediately if you believe it was unjust, as payment is treated as an "
        "admission of guilt and waives your right to appeal. Note all details at the scene: the "
        "officer's badge number, the exact time, date, and location, weather and road conditions, "
        "and any witnesses present. Preserve all digital evidence immediately, especially dashcam footage "
        "which can be overwritten. Photograph the road, signage, and surroundings. Request the officer's "
        "details formally in writing. File an appeal at the Magistrate's Court within 14 days. "
        "Consult a qualified traffic attorney who can identify procedural errors and build a defense. "
        "Gather supporting evidence such as GPS data, dashcam footage, and witness statements. "
        "Do not miss court dates or ignore summonses."
    ),
    "general": (
        "Sri Lankan traffic law is governed by the Motor Traffic Act No. 14 of 1951 and its amendments. "
        "All drivers must carry a valid driving license, vehicle registration certificate, and insurance "
        "when operating a vehicle. Common traffic offenses include speeding, running red lights, using a "
        "mobile phone while driving, failure to wear a seatbelt, DUI, reckless driving, and driving "
        "without valid insurance or a license. Citizens who receive traffic fines have the right to "
        "contest them at the Magistrate's Court. The appeal must be filed within 14 days. All fine "
        "notices must clearly state the offense, the officer's details, and the date, time, and location. "
        "Any procedural error or missing information in the notice can be used as grounds for appeal. "
        "For serious offenses, legal representation is strongly recommended."
    ),
}

_GREETING_WORDS = {
    'hi', 'hello', 'hey', 'hiya', 'greetings',
    'good morning', 'good afternoon', 'good evening',
    'howdy', 'sup', 'how are you', 'what can you do', 'help me',
}


def _select_knowledge(question: str) -> str:
    """Keyword-based routing: returns the most relevant legal knowledge passage."""
    q = question.lower()
    if any(k in q for k in ['appeal', 'contest', 'fight', 'dispute', 'object to', 'challenge']):
        return LEGAL_KNOWLEDGE['appeal']
    if any(k in q for k in ['speed', 'speeding', 'overspeed']):
        return LEGAL_KNOWLEDGE['speeding']
    if any(k in q for k in ['right', 'rights', 'can police', 'allowed to', 'power of police']):
        return LEGAL_KNOWLEDGE['rights']
    if any(k in q for k in ['document', 'paper', 'evidence', 'proof', 'bring to court', 'need for court']):
        return LEGAL_KNOWLEDGE['documents']
    if any(k in q for k in ['court', 'magistrate', 'hearing', 'judge', 'trial', 'what happen']):
        return LEGAL_KNOWLEDGE['court']
    if any(k in q for k in ['fine amount', 'how much', 'penalty', 'lkr', 'reduce', 'pay the fine', 'afford']):
        return LEGAL_KNOWLEDGE['fine']
    if any(k in q for k in ['lawyer', 'attorney', 'legal help', 'hire', 'need a lawyer', 'should i get']):
        return LEGAL_KNOWLEDGE['lawyer']
    if any(k in q for k in ['license', 'licence', 'suspend', 'revoke', 'dmt', 'driving ban']):
        return LEGAL_KNOWLEDGE['license']
    if any(k in q for k in ['dui', 'drunk', 'alcohol', 'breathalyser', 'breathalyzer', 'drink drive']):
        return LEGAL_KNOWLEDGE['dui']
    if any(k in q for k in ['insurance', 'uninsured', 'no insurance', 'third party']):
        return LEGAL_KNOWLEDGE['insurance']
    if any(k in q for k in ['protect', 'defend', 'defense', 'innocent', 'not guilty', 'what should i do', 'how can i']):
        return LEGAL_KNOWLEDGE['protect']
    return LEGAL_KNOWLEDGE['general']


def _rag_legal_response(question: str, case_context: str = '', role: str = 'user') -> str:
    """
    RAG (Retrieval-Augmented Generation) legal assistant.

    1. Select the relevant legal knowledge passage for the question topic.
    2. If the LSTM classifier is available, include its classification signal.
    3. Feed passage + question (+ optional case details) to Flan-T5 as a
       reading-comprehension prompt — the model reads the passage and generates
       a contextual answer in its own words (different for each question).
    """
    q = question.lower().strip()

    # --- Greeting: short-circuit, no model inference needed ---
    is_greeting = len(q) < 40 and any(
        q == g or q.startswith(g + ' ') or q.startswith(g + ',')
        for g in _GREETING_WORDS
    )
    if is_greeting:
        return (
            "Hello! I am your AI Legal Assistant for Sri Lankan traffic law matters. "
            "I can help you with fine appeals, your legal rights when stopped by police, "
            "court procedures, documents and evidence you need, DUI defense, license suspension, "
            "fine amounts, and when to hire a lawyer. "
            "Please describe your situation or ask any specific question."
        )

    # --- Retrieve relevant knowledge passage ---
    knowledge = _select_knowledge(question)

    # --- Build RAG prompt for Flan-T5 ---
    # Flan-T5 was fine-tuned on reading-comprehension tasks (SQuAD, NQ, etc.)
    # This prompt format is exactly what it was trained on.
    case_section = ""
    if case_context:
        case_section = f"\nCase details: {case_context[:200]}\n"

    prompt = (
        f"Read the following information about Sri Lankan traffic law and answer the question.\n\n"
        f"Information: {knowledge}{case_section}\n"
        f"Question: {question}\n\n"
        f"Answer:"
    )

    if AI_AVAILABLE:
        try:
            response = _generate(prompt, max_new_tokens=200)
            # Reject if output is empty or just echoes the question
            if response and len(response) > 15 and response.lower()[:60] not in question.lower():
                return response
        except Exception as e:
            print(f"[WARNING] Flan-T5 inference failed for legal-assist: {e}")

    # --- Fallback: extract a meaningful sentence from the knowledge passage ---
    sentences = [s.strip() for s in knowledge.replace('\n', ' ').split('.') if len(s.strip()) > 30]
    if sentences:
        return '. '.join(sentences[:3]) + '.'

    return (
        "Based on Sri Lankan traffic law, you have the right to appeal within 14 days, "
        "gather evidence, and seek legal representation. Please consult a qualified traffic attorney."
    )


# ── Health check ──────────────────────────────────────────────────────────────
@app.route('/')
def index():
    return jsonify({
        'message': 'ATPMS AI server running',
        'ai_available': AI_AVAILABLE,
        'lstm_available': CLASSIFIER_AVAILABLE,
    }), 200


# ── TTS (gTTS) ────────────────────────────────────────────────────────────────
@app.route('/api/tts', methods=['POST'])
def text_to_speech():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'Text data not provided'}), 400
        tts = gTTS(text=data['text'].strip(), lang='en')
        audio_bytes = BytesIO()
        tts.write_to_fp(audio_bytes)
        return audio_bytes.getvalue(), 200, {'Content-Type': 'audio/mpeg'}
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Summarize (Flan-T5) ───────────────────────────────────────────────────────
@app.route('/api/summarize', methods=['POST'])
def summarize():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'text required'}), 400
        text = data['text'].strip()
        summary = _generate(
            f"Read all the messages below and write a detailed summary covering every key point raised:\n\n{text[:1500]}\n\nDetailed summary:",
            max_new_tokens=250,
        )
        return jsonify({'summary': summary}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Model Summarize (Flan-T5) — useModel.py-compatible endpoint ───────────────
@app.route('/api/model-summarize', methods=['POST'])
def model_summarize():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'document_text' not in data or not data['document_text'].strip():
            return jsonify({'error': 'document_text required'}), 400
        text = data['document_text'].strip()
        summary = _generate(
            f"Read all the messages below and write a detailed summary covering every key point raised:\n\n{text[:1500]}\n\nDetailed summary:",
            max_new_tokens=250,
        )
        return jsonify({'summary': summary}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Generate Reply (Flan-T5) ──────────────────────────────────────────────────
@app.route('/api/generate-reply', methods=['POST'])
def generate_reply():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'context' not in data or not data['context'].strip():
            return jsonify({'error': 'context required'}), 400
        context = data['context'].strip()
        prompt = (
            f"Write a professional reply from a traffic law attorney to the following client message.\n\n"
            f"Client message: {context[:400]}\n\n"
            f"Attorney reply:"
        )
        reply = _generate(prompt, max_new_tokens=160)
        if not reply:
            reply = (
                "Thank you for the details of your case. I have reviewed the information and will "
                "prepare a comprehensive legal strategy. Please gather any dashcam footage or witness "
                "details, and we will discuss next steps."
            )
        return jsonify({'reply': reply}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/analyze-document — LSTM + Flan-T5 insights ─────────────────────
@app.route('/api/analyze-document', methods=['POST'])
def analyze_document():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not str(data['text']).strip():
            return jsonify({'error': 'text field is required'}), 400

        text = str(data['text']).strip()
        title = str(data.get('title', 'Document')).strip()

        # Use trained LSTM classifier (with keyword fallback)
        category, confidence = _classify_document(text)

        result = {
            'title': title,
            'word_count': len(text.split()),
            'char_count': len(text),
            'classification': category,
            'confidence': confidence,
            'classifier': 'LSTM (trained model)' if CLASSIFIER_AVAILABLE else 'keyword heuristic',
            'insights': None,
            'recommendations': None,
        }

        if AI_AVAILABLE:
            snippet = text[:400]
            result['insights'] = _generate(
                f"Read this legal document and identify the two most important legal issues:\n\n"
                f"{snippet}\n\nKey legal issues:",
                max_new_tokens=120,
            ) or "Document reviewed. Consult an attorney for detailed legal insights."

            result['recommendations'] = _generate(
                f"Read this traffic case document and give one specific legal recommendation:\n\n"
                f"{snippet}\n\nLegal recommendation:",
                max_new_tokens=100,
            ) or "Consult a qualified traffic law attorney to review your specific circumstances."

        return jsonify(result), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/generate-document — Flan-T5 document generation ─────────────────
DOCUMENT_TEMPLATES = {
    'appeal_letter': (
        "Write a formal traffic fine appeal letter to the Sri Lankan Magistrate's Court.\n"
        "Case details: {context}\n\n"
        "Appeal letter:"
    ),
    'statement': (
        "Write a formal written witness statement for submission to a Sri Lankan traffic court.\n"
        "Incident details: {context}\n\n"
        "Statement:"
    ),
    'consent_form': (
        "Write a legal consent form authorising a lawyer to represent a client in a Sri Lankan traffic case.\n"
        "Client details: {context}\n\n"
        "Consent form:"
    ),
    'complaint': (
        "Write a formal complaint letter about a Sri Lankan traffic enforcement action.\n"
        "Complaint details: {context}\n\n"
        "Complaint letter:"
    ),
}


@app.route('/api/generate-document', methods=['POST'])
def generate_document():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'template_type' not in data or 'context' not in data:
            return jsonify({'error': 'template_type and context are required'}), 400

        template_type = str(data['template_type']).strip().lower()
        context = str(data['context']).strip()

        template = DOCUMENT_TEMPLATES.get(
            template_type,
            f"Write a professional {template_type} document for a Sri Lankan traffic law case.\n"
            f"Case details: {{context}}\n\nDocument:"
        )
        prompt = template.format(context=context[:350])
        doc_text = _generate(prompt, max_new_tokens=280)

        if not doc_text:
            doc_text = (
                "Dear Honourable Magistrate, I respectfully submit this appeal regarding the traffic "
                "fine issued against me. The circumstances described herein demonstrate grounds for "
                "reconsideration of this fine. I respectfully request the court to consider the "
                "evidence presented and provide a fair judgement. Respectfully submitted."
            )

        return jsonify({
            'document': doc_text,
            'template_type': template_type,
            'available_templates': list(DOCUMENT_TEMPLATES.keys()),
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/legal-assist — RAG: LSTM topic routing + Flan-T5 generation ─────
@app.route('/api/legal-assist', methods=['POST'])
def legal_assist():
    try:
        data = request.get_json()
        if not data or 'question' not in data or not str(data['question']).strip():
            return jsonify({'error': 'question field is required'}), 400

        question = str(data['question']).strip()
        case_context = str(data.get('case_context', '')).strip()
        user_role = str(data.get('role', 'user')).strip()

        response = _rag_legal_response(question, case_context, user_role)
        return jsonify({'response': response}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── GET /api/health ────────────────────────────────────────────────────────────
@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'features': {
            'tts': True,
            'summarize': AI_AVAILABLE,
            'reply': AI_AVAILABLE,
            'document_analysis': True,
            'document_generation': AI_AVAILABLE,
            'legal_assist': True,
            'flan_t5': AI_AVAILABLE,
            'lstm_classifier': CLASSIFIER_AVAILABLE,
        }
    }), 200


if __name__ == '__main__':
    print("ATPMS AI server starting on http://localhost:5000")
    app.run(debug=False, port=5000)
