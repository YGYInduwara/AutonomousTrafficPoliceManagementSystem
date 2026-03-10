# Python Chatbot API Server

This server loads the trained `chatbot_brain.pkl` model and exposes a REST API for the AI Chatbot frontend.

## Setup

```bash
cd python-chatbot
pip install -r requirements.txt
```

## Place Your Model

Copy your trained `chatbot_brain.pkl` file into this folder:

```bash
cp /path/to/your/chatbot_brain.pkl ./chatbot_brain.pkl
```

## Run

```bash
python chatbot_api.py
```

Server starts on `http://localhost:5001`

## API Endpoints

### POST /api/chat
Send a message and get a reply.

**Request:**
```json
{ "message": "What is the penalty for speeding?" }
```

**Response:**
```json
{ "reply": "Law: Speeding\nFine: Rs. 2500\nDetails: ..." }
```

### GET /health
Check server status.

**Response:**
```json
{ "status": "ok", "brain_loaded": true, "rows": 150 }
```
