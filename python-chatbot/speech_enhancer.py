"""
Police Entry Speech Accuracy Enhancer
Provides text correction and post-processing for speech recognition output
to achieve higher accuracy for both English and Sinhala speech input.

Usage:
  POST /api/correct
  Body: { "text": "raw speech text", "language": "en" or "si" }
  Response: { "corrected": "corrected text", "confidence": 0.95 }

Run: python speech_enhancer.py
Server: http://localhost:5002
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import re

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000"])

# ── English legal/police term corrections ──
ENGLISH_CORRECTIONS = {
    # Common mishearings
    r"\bsee you are\b": "CID",
    r"\bsea I D\b": "CID",
    r"\benny see\b": "NIC",
    r"\bN I see\b": "NIC",
    r"\bcontest able\b": "constable",
    r"\bcondor stable\b": "constable",
    r"\bsergeant\b": "sergeant",
    r"\bsargent\b": "sergeant",
    r"\bin specter\b": "inspector",
    r"\bin spector\b": "inspector",
    r"\bASP\b": "ASP",
    r"\bass p\b": "ASP",
    r"\bsuper intended\b": "superintendent",
    r"\bsuper intendant\b": "superintendent",
    r"\bDIG\b": "DIG",
    r"\bIG P\b": "IGP",
    r"\bintrocksicated\b": "intoxicated",
    r"\bin toxicated\b": "intoxicated",
    r"\bDUI\b": "DUI",
    r"\bdo you eye\b": "DUI",
    r"\bbreathe a lizer\b": "breathalyzer",
    r"\bbreath a lyser\b": "breathalyzer",
    r"\bbreathalyser\b": "breathalyzer",
    r"\bover taking\b": "overtaking",
    r"\bover take\b": "overtake",
    r"\bread light\b": "red light",
    r"\bseat belt\b": "seatbelt",
    r"\bseat built\b": "seatbelt",
    r"\bhelm it\b": "helmet",
    r"\bhell meat\b": "helmet",
    r"\bdriving license\b": "driving license",
    r"\bdriving licence\b": "driving license",
    r"\bregistration\b": "registration",
    r"\bregistar\b": "registration",
    r"\bvehicle\b": "vehicle",
    r"\bwe heckle\b": "vehicle",
    r"\bweehicle\b": "vehicle",
    r"\baccident\b": "accident",
    r"\baxe ident\b": "accident",
    r"\binjured\b": "injured",
    r"\bin jured\b": "injured",
    r"\bpedestrian\b": "pedestrian",
    r"\bpadestrian\b": "pedestrian",
    r"\bpetastrian\b": "pedestrian",
    r"\bjunction\b": "junction",
    r"\bjunk shun\b": "junction",
    r"\bintersection\b": "intersection",
    r"\binter section\b": "intersection",
    r"\bspeed limit\b": "speed limit",
    r"\bspeed limbit\b": "speed limit",
    r"\bkilometers per hour\b": "km/h",
    r"\bKPH\b": "km/h",
    r"\bblood alcohol\b": "blood alcohol",
    r"\balcohol level\b": "alcohol level",
    r"\bfirst information report\b": "First Information Report",
    r"\bFIR\b": "FIR",
    r"\bef I are\b": "FIR",
    r"\bbail\b": "bail",
    r"\bmagistrate\b": "magistrate",
    r"\bmagistry\b": "magistrate",
    r"\bcourtesy\b": "court case",
    r"\bcourt case\b": "court case",
    r"\bwarrant\b": "warrant",
    r"\bworen\b": "warrant",
    r"\bstatement\b": "statement",
    r"\bstate meant\b": "statement",
    r"\bwitness\b": "witness",
    r"\bwittness\b": "witness",
    r"\bevidence\b": "evidence",
    r"\bever dense\b": "evidence",
    r"\bcomplaint\b": "complaint",
    r"\bcomplain\b": "complaint",
    r"\bmust have\b": "must have",
    # Numbers/time patterns
    r"\b(\d{1,2})\s*(?:o clock|oclock|a clock)\b": r"\1 o'clock",
    r"\b(\d{1,2})\s*(?:PM|pm|p m|p.m)\b": r"\1 PM",
    r"\b(\d{1,2})\s*(?:AM|am|a m|a.m)\b": r"\1 AM",
}

# ── Sinhala speech corrections ──
SINHALA_CORRECTIONS = {
    # Common Sinhala mishearings in speech recognition
    r"පොලි[සශ]ිය": "පොලිසිය",
    r"මහ[තද]රු": "මහත්මයා",
    r"වාහන[යස]": "වාහනය",
    r"බල[පත]ත්‍රය": "බලපත්‍රය",
    r"දඩ[යයස]": "දඩය",
    r"නීතිය[ටස]": "නීතියට",
    r"වේග[සබ]ීම[අා]": "වේගයෙන්",
    r"හෙල්මට[යා]": "හෙල්මටය",
    r"මද්‍යප[නා]": "මද්‍යපානය",
    r"රිය[දව]ුරු": "රියදුරු",
    r"අනතුර[කටස]": "අනතුර",
}

# ── Common filler/noise removal ──
FILLER_PATTERNS = [
    r"\b(?:um+|uh+|ah+|eh+|hmm+|er+)\b",
    r"\b(?:like|basically|actually|literally)\b(?=\s+(?:um|uh|ah|like))",
]

# ── Punctuation rules ──
def add_punctuation(text):
    """Add basic punctuation to speech recognition output."""
    # Capitalize first letter
    if text and text[0].islower():
        text = text[0].upper() + text[1:]

    # Add period at end if missing
    if text and text[-1] not in '.!?':
        text = text + '.'

    # Capitalize after periods
    text = re.sub(r'(\.\s+)([a-z])', lambda m: m.group(1) + m.group(2).upper(), text)

    # Capitalize "I" standalone
    text = re.sub(r'\bi\b', 'I', text)

    return text


def correct_english(text):
    """Apply English speech corrections."""
    corrected = text
    for pattern, replacement in ENGLISH_CORRECTIONS.items():
        corrected = re.sub(pattern, replacement, corrected, flags=re.IGNORECASE)

    # Remove fillers
    for filler in FILLER_PATTERNS:
        corrected = re.sub(filler, '', corrected, flags=re.IGNORECASE)

    # Clean up extra spaces
    corrected = re.sub(r'\s+', ' ', corrected).strip()

    # Add punctuation
    corrected = add_punctuation(corrected)

    return corrected


def correct_sinhala(text):
    """Apply Sinhala speech corrections."""
    corrected = text
    for pattern, replacement in SINHALA_CORRECTIONS.items():
        corrected = re.sub(pattern, replacement, corrected)

    # Clean up extra spaces  
    corrected = re.sub(r'\s+', ' ', corrected).strip()

    return corrected


def calculate_confidence(original, corrected):
    """Estimate confidence based on how many corrections were needed."""
    if not original:
        return 1.0
    # Count character-level differences
    changes = sum(1 for a, b in zip(original, corrected) if a != b)
    changes += abs(len(original) - len(corrected))
    max_len = max(len(original), len(corrected), 1)
    similarity = 1.0 - (changes / max_len)
    return round(max(similarity, 0.5), 2)


@app.route('/api/correct', methods=['POST'])
def correct_text():
    data = request.get_json()
    if not data or 'text' not in data:
        return jsonify({"error": "No text provided"}), 400

    text = data['text']
    language = data.get('language', 'en')

    if language == 'si':
        corrected = correct_sinhala(text)
    else:
        corrected = correct_english(text)

    confidence = calculate_confidence(text, corrected)

    return jsonify({
        "corrected": corrected,
        "original": text,
        "confidence": confidence,
        "language": language,
    })


@app.route('/api/correct/batch', methods=['POST'])
def correct_batch():
    """Correct multiple texts at once."""
    data = request.get_json()
    if not data or 'texts' not in data:
        return jsonify({"error": "No texts provided"}), 400

    language = data.get('language', 'en')
    results = []

    for item in data['texts']:
        text = item if isinstance(item, str) else item.get('text', '')
        if language == 'si':
            corrected = correct_sinhala(text)
        else:
            corrected = correct_english(text)
        confidence = calculate_confidence(text, corrected)
        results.append({
            "corrected": corrected,
            "original": text,
            "confidence": confidence,
        })

    return jsonify({"results": results, "language": language})


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok",
        "service": "speech-enhancer",
        "english_rules": len(ENGLISH_CORRECTIONS),
        "sinhala_rules": len(SINHALA_CORRECTIONS),
    })


if __name__ == '__main__':
    print("Starting Speech Accuracy Enhancer on port 5002...")
    print(f"  English correction rules: {len(ENGLISH_CORRECTIONS)}")
    print(f"  Sinhala correction rules: {len(SINHALA_CORRECTIONS)}")
    app.run(host='0.0.0.0', port=5002, debug=False, threaded=True)
