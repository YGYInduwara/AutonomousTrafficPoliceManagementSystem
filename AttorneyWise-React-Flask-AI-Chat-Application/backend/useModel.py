from flask import Flask, jsonify, request
import logging

app = Flask(__name__)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ── Load Flan-T5 (same model used by tts_server.py) ──────────────────────────
AI_AVAILABLE = False
tokenizer = None
model = None

try:
    from transformers import T5Tokenizer, T5ForConditionalGeneration
    import torch
    logger.info("Loading Flan-T5 model...")
    _model_name = "google/flan-t5-base"
    tokenizer = T5Tokenizer.from_pretrained(_model_name)
    model = T5ForConditionalGeneration.from_pretrained(_model_name)
    model.eval()
    AI_AVAILABLE = True
    logger.info("Flan-T5 loaded successfully.")
except Exception as e:
    logger.error("Flan-T5 unavailable: %s. Run: pip install torch transformers", str(e))


def generate_summary(document_text: str) -> str:
    """
    Summarize a chat conversation using Flan-T5.
    Flan-T5 is an instruction-tuned encoder-decoder — it understands
    'Summarize the key points of this conversation:' style prompts.
    """
    if not AI_AVAILABLE:
        raise RuntimeError("AI model not available. Run: pip install torch transformers")

    # Trim to 1200 chars so the prompt fits within Flan-T5's 512-token input limit
    text = document_text.strip()[:1200]
    prompt = (
        f"Summarize the key points of this conversation between a citizen, "
        f"a lawyer, and an AI legal assistant about a traffic fine case:\n\n{text}"
    )

    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        max_length=512,
        truncation=True,
        padding=True,
    )
    import torch
    with torch.no_grad():
        outputs = model.generate(
            inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=250,
            num_beams=4,
            early_stopping=True,
            no_repeat_ngram_size=3,
            repetition_penalty=1.5,
            length_penalty=1.2,
        )
    summary = tokenizer.decode(outputs[0], skip_special_tokens=True).strip()
    return summary


@app.route('/api/model-summarize', methods=['POST'])
def summarize_document():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.json
        if not data or 'document_text' not in data or not data['document_text'].strip():
            return jsonify({'error': "'document_text' field is missing or empty"}), 400

        summary = generate_summary(data['document_text'])
        return jsonify({'summary': summary}), 200

    except Exception as e:
        logger.error("Summarization error: %s", str(e))
        return jsonify({'error': 'An error occurred during summarization.'}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5002)
