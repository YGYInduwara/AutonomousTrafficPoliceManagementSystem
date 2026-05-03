"""
AI Chatbot Blueprint — Traffic law Q&A via sentence-transformer + Singlish/Sinhala support.
Registered under /chatbot prefix in the unified server.
"""

from flask import Blueprint, request, jsonify
import pickle
import re
from pathlib import Path

chatbot_bp = Blueprint('chatbot', __name__, url_prefix='/chatbot')

# ── Load chatbot brain ──
BRAIN_PATH = Path(__file__).parent.parent / "python-chatbot" / "chatbot_brain.pkl"

brain_loaded = False
data_embeddings = None
df = None
st_model = None

try:
    with open(BRAIN_PATH, 'rb') as f:
        data = pickle.load(f)
    data_embeddings = data['embeddings']
    df = data['df']

    from sentence_transformers import SentenceTransformer, util
    st_model = SentenceTransformer('all-MiniLM-L6-v2')
    print(f"[CHATBOT] Brain loaded: {len(df)} rows from {BRAIN_PATH}")
    brain_loaded = True
except Exception as e:
    print(f"[CHATBOT] Error loading brain: {e}")

# ── Translator ──
translator_instance = None
try:
    from googletrans import Translator
    translator_instance = Translator()
except Exception:
    print("[CHATBOT] googletrans not available — translation disabled")

# ── Singlish → English mapping ──
SINGLISH_MAP = {
    r"\blyson\b|\blaisan\b|\blicen\b|\bbalapathraya\b|\blaisen\b|\blisen\b|\blaisn\b|\blicense\b|\bbalapathara\b|\bbala\s*pathra\b": "license",
    r"\bdriving\s*licence\b|\bdriving\s*license\b|\briya\s*duru\s*balapatraya\b|\bdriving\s*lisn\b": "driving license",
    r"\bbeela\b|\bbeebath\b|\bbiwa\b|\bmathpan\b|\bbibba\b|\bbib+a\b|\bmadhyapan\b|\bdrunk\b|\bbonna\b|\bbee\s*la\b|\bmadyasara\b": "drunk driving",
    r"\bdada\b|\bdadaya\b|\bmuda\b|\bdandanaya\b|\bdandan\b|\bdand\b|\bfain\b|\bdada\s*eka\b": "fine penalty",
    r"\bnathiwa\b|\bnathuwa\b|\bnathi\b|\bnethiwa\b|\bnethuw\b|\bna\s*thiwa\b": "without",
    r"\bhismala\b|\bhelmata\b|\bhelmeta\b|\bhelmet\s*eka\b|\bhelmaya\b": "helmet",
    r"\bkaha\s*iri\b|\biri\b|\birak\b|\blane\s*eka\b|\bmarga\s*teeraya\b": "lane violation",
    r"\bneethi\b|\bnithi\b|\bnithiya\b|\brules\b|\bneethiya\b|\bneethi\s*reethi\b|\bneethipotha\b": "traffic laws",
    r"\bspeed\b|\bspeedeka\b|\bwega\b|\bivara\b|\bivarin\b|\bhari\s*wega\b|\bspeed\s*eka\b": "speeding",
    r"\bparking\b|\bpark\s*karanawa\b|\bpark\s*eka\b|\bnawathwanawa\b": "parking violation",
    r"\bsignal\b|\blight\b|\btraffic\s*light\b|\brathapaha\b|\brath\b|\bpahana\b": "traffic signal",
    r"\bseatbelt\b|\bbelt\b|\bpattiya\b|\bsheet\s*belt\b|\bseat\s*belt\s*eka\b": "seat belt",
    r"\bovertake\b|\bpasse\b|\bpasskaranawa\b|\bathinbas\b|\bathin\s*bas\b|\bovartake\b": "overtaking",
    r"\binsurance\b|\brakshanaya\b|\binshurans\b|\binsurance\s*eka\b|\braksana\b": "insurance",
    r"\brevenue\b|\brevenue\s*license\b|\bradha\b|\bradhawa\b|\brevniu\b": "revenue license",
    r"\bphone\b|\bmobile\b|\bphone\s*eka\b|\bdurakathana\b|\bduraka\b|\bfone\b": "using mobile phone while driving",
    r"\baccident\b|\baksident\b|\bhadisi\b|\bhadisiya\b|\baksi\b": "accident",
    r"\bvehicle\b|\bwahana\b|\bwahanaya\b|\bcar\s*eka\b|\bbike\s*eka\b|\bbas\s*eka\b|\blorry\b": "vehicle",
    r"\bpolice\b|\bpolisiya\b|\bpolis\b|\bpolisiyata\b": "police",
    r"\broad\b|\bpara\b|\bpaarai\b|\bmarga\b|\bmargaya\b": "road",
}

GREETING_WORDS = [
    'hi', 'hello', 'hey', 'kohomada', 'kohomade', 'ayubowan',
    '\u0dcf\u0dba\u0dd4\u0db6\u0ddd\u0dc0\u0db1\u0dca',
    'aybowan', 'ayo', 'halo', 'machan', 'machang',
]

SINGLISH_INDICATORS = [
    'eka', 'karanawa', 'kiyanawa', 'tiyenawa', 'wenawa', 'wela',
    'nathi', 'beela', 'dada', 'mokada', 'kohomada', 'monawada',
    'nathuwa', 'naththam', 'ethakota', 'e', 'me', 'oya', 'mama',
    'api', 'mokak', 'keeyada', 'kochchara', 'hadata', 'bada',
]

FALLBACK_RESPONSES = {
    'english': {
        'greeting': "Hello! I am available, but my full legal knowledge pack is not loaded right now.",
        'speed': "Speeding penalties depend on vehicle type and road category. Please check the latest Sri Lanka traffic schedule.",
        'license': "Please carry driving license, revenue license, and insurance while driving.",
        'default': "I am running in basic mode right now. Please ask short questions about traffic fines, license, helmet, seatbelt, or insurance.",
    },
    'singlish': {
        'greeting': "Ayubowan! Mama online. Eth full neethi data pack eka dan load wela ne.",
        'speed': "Speed karanawa nam vehicle ekata saha road type ekata adala fine venas wenawa.",
        'license': "Driving license, revenue license saha insurance papers laga thiyaganna.",
        'default': "Dan basic mode eke innawa. Fine, license, helmet, seatbelt, insurance gena podi prasna ahanna.",
    },
    'sinhala': {
        'greeting': "ආයුබෝවන්! මම online. නමුත් සම්පූර්ණ නීති දත්ත පැකේජය දැනට load වී නැහැ.",
        'speed': "වේගය ඉක්මවීමේ දඩය වාහන වර්ගය සහ මාර්ග වර්ගය අනුව වෙනස් වේ.",
        'license': "රියදුරු බලපත්‍රය, රෙවිනියු බලපත්‍රය සහ රක්ෂණ ලේඛන රැගෙන යන්න.",
        'default': "දැනට basic mode එකේ ක්‍රියාත්මකයි. දඩ, බලපත්‍ර, helmet, seatbelt, insurance ගැන කෙටි ප්‍රශ්න අහන්න.",
    },
}


def detect_language(text):
    sinhala_chars = sum(1 for c in text if '\u0d80' <= c <= '\u0dff')
    if sinhala_chars > 0:
        return 'sinhala'
    lower = text.lower()
    singlish_score = sum(1 for w in SINGLISH_INDICATORS if w in lower.split())
    for pattern in SINGLISH_MAP:
        if re.search(pattern, lower):
            singlish_score += 2
    if singlish_score >= 1:
        return 'singlish'
    return 'english'


def fix_query(text):
    text = text.lower()
    for pattern, replacement in SINGLISH_MAP.items():
        text = re.sub(pattern, replacement, text)
    return text


def translate_to_english(text):
    if not translator_instance:
        return text
    try:
        result = translator_instance.translate(text, dest='en')
        return result.text
    except Exception:
        return text


def translate_to_sinhala(text):
    if not translator_instance:
        return text
    try:
        result = translator_instance.translate(text, dest='si')
        return result.text
    except Exception:
        return text


def normalize_preferred_language(preferred_language):
    if preferred_language in ['si', 'si-LK', 'sinhala']:
        return 'sinhala'
    if preferred_language in ['en', 'en-US', 'english']:
        return 'english'
    return None


def get_fallback_response(user_text, preferred_language=None):
    lang = normalize_preferred_language(preferred_language) or detect_language(user_text)
    pack = FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['english'])
    lower = user_text.lower().strip()

    if not lower:
        return pack['default']

    if lower.rstrip('!?.') in GREETING_WORDS:
        return pack['greeting']

    if any(token in lower for token in ['speed', 'වේග', 'wega']):
        return pack['speed']

    if any(token in lower for token in ['license', 'licence', 'balapath', 'බලපත්']):
        return pack['license']

    return pack['default']


def get_chat_response(user_text, preferred_language=None):
    preferred_lang = normalize_preferred_language(preferred_language)

    if not brain_loaded:
        return get_fallback_response(user_text, preferred_lang)
    try:
        from sentence_transformers import util

        user_text = user_text.strip()
        if not user_text:
            return "Please enter a message."

        lang = preferred_lang or detect_language(user_text)

        if user_text.lower().strip().rstrip('!?.') in GREETING_WORDS:
            if lang == 'sinhala':
                return "\u0dcf\u0dba\u0dd4\u0db6\u0ddd\u0dc0\u0db1\u0dca! \u0db8\u0db8 \u0dbb\u0dae\u0dc0\u0dcf\u0dc4\u0db1 \u0db4\u0ddc\u0dbd\u0dd2\u0dc3\u0dca AI \u0dc3\u0dc4\u0dcf\u0dba\u0d9a. \u0db1\u0dd3\u0dad\u0dd2 \u0dc3\u0dc4 \u0daf\u0da9 \u0db8\u0dd4\u0daf\u0dbd\u0dca \u0d9c\u0dd5\u0db1 \u0dc0\u0dd2\u0db8\u0dc3\u0db1\u0dca\u0db1."
            elif lang == 'singlish':
                return "Ayubowan! Mama traffic police AI assistant. Neethi saha dada mudal gaena prasnayak ahanna."
            else:
                return "Hello! I am the Traffic Police AI Assistant. Ask me about traffic laws, fines, and penalties in Sri Lanka."

        queries = re.split(r'\band\b|\bha\b|,|\+|\bsaha\b|\bsahaa\b', user_text.lower())
        all_results = []
        seen_laws = set()

        for q in queries:
            q = q.strip()
            if not q:
                continue

            processed_q = fix_query(q)

            if lang == 'sinhala':
                search_query = translate_to_english(q)
            elif lang == 'singlish':
                search_query = processed_q
                translated = translate_to_english(processed_q)
                if translated and translated != processed_q:
                    search_query = translated
            else:
                search_query = processed_q

            query_embedding = st_model.encode(search_query, convert_to_tensor=True)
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

        if lang == 'sinhala':
            return translate_to_sinhala(combined)
        return combined

    except Exception as e:
        print(f"[CHATBOT] Error: {e}")
        return "A system error occurred. Please try again."


@chatbot_bp.route('/chat', methods=['POST'])
def chat():
    data = request.get_json()
    if not data or 'message' not in data:
        return jsonify({"error": "No message provided"}), 400
    reply = get_chat_response(data['message'], data.get('responseLanguage'))
    return jsonify({"reply": reply})


@chatbot_bp.route('/health', methods=['GET'])
def chatbot_health():
    return jsonify({
        "status": "ok",
        "brain_loaded": brain_loaded,
        "rows": len(df) if brain_loaded else 0,
    })
