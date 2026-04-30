ATPMS - Autonomous Traffic Police Management System
An integrated, citizen-facing, officer-facing and field level digital platform for the Sri Lankan traffic-justice ecosystem. Built as a four module group research project at the Sri Lanka Institute of Information Technology (SLIIT), Department of Information Technology, BSc (Hons) in Information Technology final-year dissertation, April 2026.
   

Table of Contents
1.	What is ATPMS?
2.	The Four Modules
3.	System Architecture
4.	Tech Stack
5.	Repository Layout
6.	Prerequisites
7.	Quick Start
8.	Detailed Setup - Module by Module
9.	Running the Platform
10.	Environment Variables
11.	API Surface
12.	Database Collections
13.	Testing
14.	Deployment — Private Cloud
15.	Cross-Module Integration Boundaries
16.	Performance Targets and Achieved
17.	Known Limitations
18.	Roadmap
19.	Team and Contributions
20.	Supervisor and Acknowledgements
21.	License

What is ATPMS?
Sri Lankan traffic enforcement suffers from a tightly coupled set of structural inefficiencies paper-based fine issuance prone to forgery and loss, court backlogs that drag a single case across many months, no quick channel for citizens to summon help during roadside harassment, no structured digital evidence to defend a contested fine, language barriers between Sinhala/English/Singlish-speaking officers and citizens, manual hotspot deployment by intuition rather than data, fixed-cycle traffic signals producing avoidable congestion, and a population of legal practitioners citizens cannot easily search or rank.
ATPMS addresses this end-to-end chain through a single integrated platform built around four interlocking modules contributed by four authors. It runs on commodity hardware, uses no commercial cloud-AI subscription beyond a per-call Azure AI Vision invocation in the OCR pipeline, and respects Sri Lankan data sovereignty through a private-cloud deployment topology.

The Four Modules
#	Module	Owner	Headline Capability
1	Citizen Safety, Vault, Court & AttorneyWise	Y.G.Y. Induwara (IT22642332)	Haversine SOS dispatch · private-cloud evidence vault · court slot booking · Flan-T5 legal AI · ranked lawyer marketplace
2	Smart Traffic Signal Coordination & ESP32	W.V.D. Lakshan (IT22560308)	14-page traffic frontend · YOLOv8 vehicle detection · Webster simulation · green-wave coordination · m1–m6 ESP32 hardware sync
3	Fine Management & Predictive Task Assignment	S.W.B.G.T. Bandara (IT22638304)	Azure AI Vision OCR · Label-Based Heuristic Parsing · K-Means++ hotspot clustering · OpenStreetMap Overpass integration
4	Bilingual Chatbot & Police Voice Entry	W.A.D.P. Wanniarachchi (IT22601056)	Sinhala/English/Singlish AI Police Assistant · Whisper voice transcription · structured PoliceEntry PDFs
________________________________________
System Architecture
┌──────────────────────────────────────────────────────────────────────┐
│ CLIENT TIER — five role-specific Next.js shapes                       │
│  Citizen · Police · Court Staff · Lawyer · Admin                      │
└────────────────────────────────┬─────────────────────────────────────┘
                                 │ HTTPS · JWT
                                 ▼
                  ┌──────────────────────────────┐
                  │ NGINX reverse proxy          │
                  │ TLS · rate-limit · JWT verify│
                  └──────────────┬───────────────┘
                                 │
┌════════════════════════════════│════════════════════════════════════┐
║         PRIVATE-CLOUD BOUNDARY  │  (VPN · hardware-2FA SSH)         ║
║                                 ▼                                    ║
║ ┌───────────────────────────────────────────────────────────────┐   ║
║ │ APPLICATION TIER — Next.js 15 · TypeScript · Mongoose         │   ║
║ │ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                   │   ║
║ │ │ MOD 1  │ │ MOD 2  │ │ MOD 3  │ │ MOD 4  │                   │   ║
║ │ │ Safety │ │Traffic │ │Fines + │ │Chatbot │                   │   ║
║ │ │ Vault  │ │ ESP32  │ │Hotspot │ │ Voice  │                   │   ║
║ │ │ Court  │ │ YOLO   │ │ OCR    │ │  PDF   │                   │   ║
║ │ │ A-Wise │ │ Webst. │ │ K-M++  │ │ Whisp. │                   │   ║
║ │ └────────┘ └────────┘ └────────┘ └────────┘                   │   ║
║ └─────────────────────────────┬─────────────────────────────────┘   ║
║                               │                                      ║
║ ┌──────────────┐ ┌────────────┴────────────┐ ┌─────────────┐        ║
║ │ MongoDB      │ │ Three Flask micro-      │ │ File volume │        ║
║ │ (shared)     │ │ services:               │ │ + SHA-256   │        ║
║ │              │ │  • AttorneyWise (Flan-T5)│ │ hashing     │        ║
║ │              │ │  • Smart-Traffic (YOLO)  │ │             │        ║
║ │              │ │  • Bilingual (Whisper)   │ │             │        ║
║ └──────────────┘ └─────────────────────────┘ └─────────────┘        ║
╚══════════════════════════════════════════════════════════════════════╝
                                 │
                                 ▼
External services (proxied): Azure AI Vision · OSM Overpass · Vercel Cron · ESP32 polling
A full visual architecture diagram is included in the group thesis report (Section 2.7, Figure 2.7.1) and as a standalone PDF in docs/architecture-diagram.pdf.

Tech Stack
Frontend (all modules)
•	Next.js 15 (App Router) — server-side rendering and API routes
•	React 18 with TypeScript 5
•	Tailwind CSS 3 + shadcn/ui primitives
•	Leaflet + React-Leaflet for maps
•	Recharts for analytics dashboards
•	next-intl for English / Sinhala / Tamil localisation
•	React Hook Form + Zod for client-side validation
Backend
•	Mongoose 8 as the ODM
•	MongoDB Atlas (development) / self-hosted MongoDB (private-cloud production)
•	bcryptjs (cost factor 10) for password hashing
•	jsonwebtoken for JWT signing/verification
Three Python Flask micro-services
•	AttorneyWise - Flan-T5-base (Hugging Face Transformers + PyTorch) + gTTS
•	Smart-Traffic-Engine - Ultralytics YOLOv8 + OpenCV + scipy/statsmodels/scikit-learn/pandas
•	Bilingual-Chatbot-Engine - OpenAI Whisper-small + paraphrase-multilingual-MiniLM-L12-v2 + fastText
Hardware
•	ESP32 microcontroller polling /api/traffic-status for m1–m6 GPIO control
External services
•	Microsoft Azure AI Vision — Module 3 OCR (only paid dependency)
•	OpenStreetMap Overpass API — Module 3 road-network context
•	Hugging Face Hub — model weights (first-load only)
•	Vercel Cron — daily reminder + hotspot triggers
Deployment
•	NGINX reverse-proxy gateway
•	Tier-III Sri Lankan colocated rack (e.g. Dialog Axiata Malabe, SLT Mobitel Pitipana)
•	VPN for private-cloud network isolation
•	Hardware second factor on SSH jump host

Repository Layout
atpms/
├── README.md                           ← you are here
├── package.json                        ← shared Next.js workspace
├── tsconfig.json
├── tailwind.config.js
├── next.config.js
├── .env.example
│
├── app/                                ← Next.js App Router (all modules)
│   ├── layout.tsx
│   ├── [locale]/
│   │   ├── citizen/                    ← Module 1 + 4 citizen UI
│   │   ├── police/                     ← Module 1 + 3 + 4 police UI
│   │   ├── court/                      ← Module 1 court-staff UI
│   │   ├── lawyer/                     ← Module 1 lawyer UI
│   │   ├── admin/                      ← all-modules admin UI
│   │   └── traffic/                    ← Module 2 control-room UI
│   │
│   └── api/                            ← Next.js API routes
│       ├── auth/                       ← shared
│       ├── safety/                     ← Module 1
│       ├── vaults/                     ← Module 1
│       ├── court/                      ← Module 1
│       ├── lawyers/                    ← Module 1
│       ├── cron/                       ← Module 1 + 3
│       ├── traffic/                    ← Module 2 (30+ routes)
│       ├── traffic-status/             ← Module 2 (ESP32 poll)
│       ├── fines/                      ← Module 3
│       ├── hotspots/                   ← Module 3
│       ├── chat/                       ← Module 4
│       └── voice-entry/                ← Module 4
│
├── lib/                                ← shared TypeScript helpers
│   ├── db.ts                           ← Mongoose connection cache
│   ├── auth.ts                         ← JWT + RBAC middleware
│   ├── policeStations.ts               ← Module 1 — 46-station registry + Haversine
│   ├── courts.ts                       ← Module 1 — court list
│   ├── audit.ts                        ← shared audit log writer
│   └── notify.ts                       ← shared notification fan-out
│
├── models/                             ← Mongoose schemas
│   ├── User.ts                         ← shared (5-role discriminator)
│   ├── Notification.ts                 ← shared
│   ├── AuditLog.ts                     ← shared
│   ├── Fine.ts                         ← Module 3 (consumed by 1, 4)
│   ├── Vault.ts                        ← Module 1
│   ├── EvidenceFile.ts                 ← Module 1
│   ├── EmergencyAlert.ts               ← Module 1
│   ├── CourtAvailability.ts            ← Module 1
│   ├── CourtSchedule.ts                ← Module 1
│   ├── Junction.ts                     ← Module 2
│   ├── VehicleCount.ts                 ← Module 2
│   ├── Prediction.ts                   ← Module 2
│   ├── TrafficSetting.ts               ← Module 2
│   ├── Hotspot.ts                      ← Module 3
│   ├── ChatSession.ts                  ← Module 4
│   └── PoliceEntry.ts                  ← Module 4
│
├── components/                         ← shared React components
│   ├── ui/                             ← shadcn/ui primitives
│   ├── LocationMap.tsx
│   ├── SosButton.tsx
│   ├── VaultViewer.tsx
│   ├── LicenceScanner.tsx              ← Module 3
│   ├── HotspotMap.tsx                  ← Module 3
│   ├── TrafficSimulation.tsx           ← Module 2
│   ├── ChatPanel.tsx                   ← Module 4
│   └── VoiceRecorder.tsx               ← Module 4
│
├── public/                             ← static assets
│   └── uploads/                        ← evidence files (private volume)
│
├── attorneywise-flask/                 ← Module 1 Flask service
│   ├── app.py
│   ├── requirements.txt
│   └── README.md
│
├── traffic-flask/                      ← Module 2 Flask service
│   ├── server.py
│   ├── models/                         ← YOLOv8 weights
│   ├── requirements.txt
│   └── README.md
│
├── chatbot-flask/                      ← Module 4 Flask service
│   ├── app.py
│   ├── corpus/                         ← curated Sin/Eng/Singlish QA
│   ├── requirements.txt
│   └── README.md
│
├── esp32-firmware/                     ← Module 2 hardware firmware
│   ├── platformio.ini
│   ├── src/main.cpp
│   └── README.md
│
├── scripts/
│   ├── seed-all.js                     ← end-to-end synthetic seed
│   ├── seed-stations.js                ← Module 1 — 46 police stations
│   ├── seed-licences.js                ← Module 3 — synthetic licences
│   └── seed-corpus.js                  ← Module 4 — QA corpus
│
├── docs/
│   ├── architecture-diagram.pdf
│   ├── api-reference.md
│   ├── deployment-runbook.md
│   └── thesis/
│       ├── ATPMS_Group_Final_Report.pdf
│       └── individual-reports/
│
└── tests/
    ├── module1/
    ├── module2/
    ├── module3/
    └── module4/
________________________________________
Prerequisites
•	Node.js 18 LTS or newer
•	Python 3.10 or newer
•	MongoDB 6.0+ (Atlas free tier works for development)
•	Git 2.40+
•	Modern web browser (Chrome, Firefox, Edge or Safari current and one previous major version)
Hardware (Module 2 only - optional for software-only demo)
•	ESP32 development board (any variant with WiFi)
•	6 × LEDs (red/amber/green sets) or three traffic-light modules
•	Breadboard, jumper wires, 220 Ω resistors
External accounts
•	MongoDB Atlas account (or self-hosted MongoDB)
•	Microsoft Azure account with AI Vision resource (Module 3 only)
•	Hugging Face account (optional) - speeds up first model download)

Quick Start
# 1. Clone the repository
git clone https://github.com/your-org/atpms.git
cd atpms

# 2. Install Node dependencies
npm install

# 3. Copy and edit environment variables
cp .env.example .env.local
# (open .env.local in your editor and fill in MONGODB_URI, JWT_SECRET, AZURE_CV_KEY, etc.)

# 4. Set up the three Python services (in three separate terminals)
cd attorneywise-flask && pip install -r requirements.txt && python app.py     # port 5001
cd ../traffic-flask    && pip install -r requirements.txt && python server.py  # port 5000
cd ../chatbot-flask    && pip install -r requirements.txt && python app.py     # port 5002

# 5. Seed the development database
npm run seed

# 6. Start the Next.js app
npm run dev

# 7. Open http://localhost:3000
Default seeded credentials (change immediately on first login):
Role	Email	Password
Admin	admin@atpms.lk	Admin@123 (change on first login)
Citizen	citizen1@example.lk	Citizen@123
Police	officer1@police.lk	Officer@123
Court	court1@moj.lk	Court@123
Lawyer	lawyer1@basl.lk	Lawyer@123

Detailed Setup - Module by Module
Module 1 - AttorneyWise Flask service
cd attorneywise-flask
python -m venv venv
source venv/bin/activate         # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
The first invocation downloads the Flan-T5-base model weights (~990 MB) from the Hugging Face Hub and caches them under ~/.cache/huggingface/. Subsequent starts are instant.
Key endpoints:
•	POST /api/summarize - chat-thread summarisation
•	POST /api/generate-reply - attorney-tone reply drafting
•	POST /api/tts - gTTS narration
Module 2 - Traffic Flask service
cd traffic-flask
pip install -r requirements.txt
# Place YOLOv8 weights at models/yolov8n.pt
python server.py                  # binds to :5000
Key endpoints:
•	GET /health
•	POST /detect and POST /detect-file
•	POST /decisions /congestion /od-matrix /optimize-signals
•	POST /green-wave /demand-forecast /simulate
•	POST /predictions-engine /analytics-engine
Module 2 - ESP32 firmware
cd esp32-firmware
# Edit src/main.cpp: set WIFI_SSID, WIFI_PASS, API_BASE_URL
pio run --target upload --environment esp32dev
pio device monitor
The ESP32 polls GET /api/traffic-status every 500 ms and parses the m1–m6 sub-document to drive the GPIO outputs.
Module 3 - Azure AI Vision setup
1.	Create an Azure AI Vision resource in the Azure portal (free tier F0 works for ~5 000 calls/month).
2.	Copy the endpoint and key into .env.local: 
3.	AZURE_CV_ENDPOINT=https://<your-resource>.cognitiveservices.azure.com/AZURE_CV_KEY=<your-key>
4.	The OCR runs entirely inside the Next.js layer — no separate Python service needed.
Module 3 - Hotspot daily cron
The K-Means++ hotspot predictor is exposed as GET /api/cron/hotspots and is triggered:
•	Development: npm run cron:hotspots (manual)
•	Vercel: configured in vercel.json to run daily at 06:00 UTC
•	Private cloud: a system-cron entry on the application host with the CRON_SECRET bearer token
Module 4 - Bilingual Chatbot Flask service
cd chatbot-flask
pip install -r requirements.txt
# First run downloads Whisper-small (~470 MB) and the multilingual sentence-transformer (~470 MB)
python app.py                     # binds to :5002
Key endpoints:
•	POST /api/chat - semantic-search over the curated corpus
•	POST /api/voice/transcribe - Whisper STT
•	POST /api/voice-entry/finalize - structured extraction + PDF export

Running the Platform
After all four services are up, the typical start-up sequence is:
# Terminal 1 - Next.js (Modules 1, 2, 3 frontend + API)
npm run dev                       # port 3000

# Terminal 2 - Module 1 AttorneyWise
cd attorneywise-flask && python app.py    # port 5001

# Terminal 3 - Module 2 Traffic Engine
cd traffic-flask && python server.py      # port 5000

# Terminal 4 - Module 4 Chatbot Engine
cd chatbot-flask && python app.py         # port 5002

# Terminal 5 — MongoDB (skip if using Atlas)
mongod --dbpath ./data/db
Verification URLs:
URL	Expected
http://localhost:3000	Next.js home page
http://localhost:3000/api/health	{"ok":true}
http://localhost:5000/health	{"status":"ok","model":"yolov8n loaded"}
http://localhost:5001/health	{"status":"ok","model":"flan-t5-base loaded"}
http://localhost:5002/health	{"status":"ok","model":"whisper-small loaded"}
http://localhost:3000/api/traffic-status	{"m1":"red", ..., "m6":"red"} (fail-safe)
________________________________________
Environment Variables
Edit .env.local (never commit this file):
#  Database
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/atpms?retryWrites=true
MONGODB_DB=atpms

#  Auth 
JWT_SECRET=change-me-to-a-long-random-string
JWT_EXPIRES_IN=7d
BCRYPT_ROUNDS=10

#  Cron protection 
CRON_SECRET=another-long-random-string

#  Module 1 — AttorneyWise Flask service
ATTORNEYWISE_BASE_URL=http://localhost:5001

#  Module 2 — Traffic Flask service 
TRAFFIC_FLASK_BASE_URL=http://localhost:5000

#  Module 3 — Azure AI Vision 
AZURE_CV_ENDPOINT=https://<your-resource>.cognitiveservices.azure.com/
AZURE_CV_KEY=<your-key>

#  Module 3 — OpenStreetMap Overpass 
OSM_OVERPASS_URL=https://overpass-api.de/api/interpreter
OSM_BATCH_SIZE=4

#  Module 4 — Chatbot Flask service 
CHATBOT_BASE_URL=http://localhost:5002

#  File storage 
EVIDENCE_VOLUME_PATH=./public/uploads
MAX_EVIDENCE_FILE_MB=50

#  Localisation
DEFAULT_LOCALE=en
SUPPORTED_LOCALES=en,si,ta

API Surface
Module 1 — Citizen Safety, Vault, Court, AttorneyWise
POST   /api/auth/register
POST   /api/auth/login

POST   /api/safety/emergency           Citizen sends SOS
GET    /api/safety/emergency           List my alerts
POST   /api/safety/emergency/[id]/claim    Officer claims
POST   /api/safety/emergency/[id]/resolve  Officer resolves

GET    /api/vaults                     List vaults visible to me
GET    /api/vaults/[vaultId]           Read vault
POST   /api/vaults/[vaultId]/decision  Citizen accept/dispute
POST   /api/vaults/[vaultId]/grant     Grant lawyer access (allowed_users)
POST   /api/vaults/[vaultId]/upload    Upload EvidenceFile

GET    /api/court/availability         List slots
POST   /api/court/availability         Court staff publishes slot
POST   /api/court/schedules/book       Citizen books slot
GET    /api/court/schedules/my         My hearings
GET    /api/cron/reminders             Daily reminder enqueue (CRON_SECRET)

GET    /api/lawyers                    Marketplace search & rank
POST   /api/summarize                  AttorneyWise — chat thread
POST   /api/generate-reply             AttorneyWise — draft reply
POST   /api/tts                        gTTS narration
Module 2 — Smart Traffic + ESP32
GET    /api/traffic                    14 page-routes (frontend)
GET    /api/traffic/junctions
POST   /api/traffic/junctions
GET    /api/traffic/junctions/[id]
GET    /api/traffic/junctions/[id]/realtime
GET    /api/traffic/junctions/[id]/stats
POST   /api/traffic/vehicle-count
GET    /api/traffic/vehicle-count/realtime
GET    /api/traffic/vehicle-count/history
POST   /api/traffic/connections
GET    /api/traffic/connections/[connectionId]/traffic
POST   /api/traffic/traffic-lights
POST   /api/traffic/traffic-lights/phase
POST   /api/traffic/traffic-lights/auto-control
POST   /api/traffic/simulate
POST   /api/traffic/simulation
POST   /api/traffic/decisions
POST   /api/traffic/predictions
POST   /api/traffic/predictions/generate
GET    /api/traffic/analytics
GET    /api/traffic/analytics/daily
GET    /api/traffic/analytics/weekly
POST   /api/traffic/t-junction-demo
POST   /api/traffic/esp-demo
POST   /api/traffic/camera/capture
POST   /api/traffic/camera/detect
POST   /api/traffic/alerts
POST   /api/traffic/alerts/notify-police

GET    /api/traffic-status             ★ ESP32 polls this
Module 3 — Fine OCR + Hotspot
POST   /api/fines                      Officer creates Fine
POST   /api/fines/ocr                  Azure Vision + LBHPA
GET    /api/fines/[id]
POST   /api/fines/[id]/finalize        Open Module 1 vault

GET    /api/hotspots                   Latest predicted hotspots
GET    /api/hotspots/[id]              Single hotspot detail
GET    /api/cron/hotspots              Daily K-Means++ predictor (CRON_SECRET)
Module 4 — Bilingual Chatbot + Voice Entry
POST   /api/chat                       Semantic search corpus
GET    /api/chat/sessions              My chat history
POST   /api/voice/transcribe           Whisper STT (chunked)
POST   /api/voice-entry/start          Officer starts session
POST   /api/voice-entry/chunk          Officer streams audio
POST   /api/voice-entry/finalize       Structured extraction + PDF
GET    /api/voice-entry/[id]/pdf       Download PDF (also pushed to vault)

Database Collections
Collection	Owner	Schema highlights
users	shared	name, email, password (bcrypt), role, branch, barCouncilId, specialization, hourlyRate, rating
notifications	shared	user_id, type, title, body, schedule_id?, emergency_alert_id?
auditlogs	shared	actor_id, action, resource_type, resource_id, timestamp
fines	Module 3	citizen_id, officer_id, lat, lng, fine_type, licence_data (LBHPA), amount
vaults	Module 1	vault_id, fine_id, status, citizen_decision, access_level, allowed_users[]
evidencefiles	Module 1	vault_id, file_type, file_url, hash (sha256), is_tampered, metadata
emergencyalerts	Module 1	citizen_id, lat, lng, incident_type, assigned_station_*, status
courtavailabilities	Module 1	date, court_name, court_room, slot_start, is_available (compound unique idx)
courtschedules	Module 1	vault_id, case_number, hearing_date, hearing_time, status
junctions	Module 2	name, location, connections[], cameras[], phaseSequence[]
vehiclecounts	Module 2	junctionId, direction, vehicleClass, count, time-series fields
predictions	Module 2	junctionId, direction, category, confidence, targetTime
trafficsettings	Module 2	configurable values + m1–m6 simulation sync state
hotspots	Module 3	centroid_lat, centroid_lng, cluster_size, assigned_buddy_pair, road_context
chatsessions	Module 4	user_id, language, messages[]
policeentries	Module 4	officer_id, citizen_nic, vehicle_no, violation_code, transcript, pdf_url

Testing
# All modules - unit + integration
npm test

# Per-module
npm test -- tests/module1
npm test -- tests/module2
npm test -- tests/module3
npm test -- tests/module4

# End-to-end (Playwright)
npm run e2e

# Performance benchmark
npm run bench
The full thirty-three-test-case matrix is documented in Section 2.10 of the Group Final Report (docs/thesis/ATPMS_Group_Final_Report.pdf). All thirty-three pass on the local development cluster.

Deployment - Private Cloud
ATPMS is designed for a single tenant Tier-III private cloud deployment rather than a fully public hyperscaler, because Sri Lankan traffic-justice evidence is sovereign data.
Reference deployment topology
┌────────────────────────────────────────────────┐
│ Tier-III Sri Lankan colocated rack             │
│ (Dialog Axiata Malabe / SLT Mobitel Pitipana)  │
│                                                │
│ ┌──────────┐                                   │
│ │ NGINX    │ ← only public-facing component    │
│ │ (TLS)    │                                   │
│ └────┬─────┘                                   │
│      │                                         │
│ ┌────▼───────────────────────┐                 │
│ │ Application tier (Next.js) │                 │
│ │ + 3× Flask micro-services  │                 │
│ └────┬───────────────────────┘                 │
│      │                                         │
│ ┌────▼───────────────┐  ┌──────────────────┐   │
│ │ MongoDB replica set│  │ File volume      │   │
│ └────────────────────┘  └──────────────────┘   │
│                                                │
│ ┌──────────────────────────────────────────┐   │
│ │ Audit-log appliance (write-only)         │   │
│ │ + replica to second physical site        │   │
│ └──────────────────────────────────────────┘   │
│                                                │
│ ┌──────────────┐                               │
│ │ SSH jump host│ ← hardware 2FA required       │
│ └──────────────┘                               │
└────────────────────────────────────────────────┘
Key recommendations:
1.	Containerise everything - use Docker Compose for development, Kubernetes (k3s) or systemd units for the rack
2.	Pin model weights - bake Flan-T5-base, YOLOv8n and Whisper-small into the container images so first-start latency is predictable
3.	Backup MongoDB nightly - to a separate physical volume
4.	Replicate audit log - to a second Tier-III data centre
5.	Rotate JWT_SECRET and CRON_SECRET quarterly
6.	Monitor with Prometheus + Grafana - every Flask service exposes /metrics
________________________________________
Cross-Module Integration Boundaries
Four well-defined data hand-offs between modules:
┌──────────────────────┐       Fine document opens       ┌──────────────────────┐
│  Module 3 (Bandara)  │ ────────────────────────────────►│  Module 1 (Induwara) │
│  fine creation       │       a Vault one-to-one         │  vault auto-opens    │
└──────────────────────┘                                  └──────────────────────┘

┌──────────────────────┐    PoliceEntry → court PDF      ┌──────────────────────┐
│  Module 4 (Wanni..)  │ ────────────────────────────────►│  Module 1 (Induwara) │
│  voice-entry export  │  uploaded as EvidenceFile         │  vault evidence list │
└──────────────────────┘                                  └──────────────────────┘

┌──────────────────────┐    incident alert → station     ┌──────────────────────┐
│  Module 2 (Lakshan)  │ ────────────────────────────────►│  Module 1 (Induwara) │
│  alerts pipeline     │  fans out as Notification         │  officer dashboard   │
└──────────────────────┘                                  └──────────────────────┘

┌──────────────────────┐    GET /api/hotspots             ┌──────────────────────┐
│  Module 3 (Bandara)  │ ────────────────────────────────►│  Module 2 (Lakshan)  │
│  hotspot predictor   │  overlay on traffic map           │  control-room map    │
└──────────────────────┘                                  └──────────────────────┘
These four boundaries are the only places where modules read from collections they do not own. Everything else is owned-write / owned-read inside one module.
________________________________________
Performance Targets and Achieved
All numbers measured on a developer-grade laptop (Intel Core i7-1165G7, 16 GB RAM, no GPU) against MongoDB Atlas with ~50 ms RTT.
Module	Endpoint	Target (p95)	Observed (p95)
M1	SOS dispatch	500 ms	412 ms ✓
M1	Vault read	200 ms	168 ms ✓
M1	Court hearing-book	600 ms	478 ms ✓
M1	AttorneyWise summary	3 s	2.7 s ✓
M1	Lawyer marketplace	300 ms	220 ms ✓
M2	Traffic simulate	1 s	740 ms ✓
M2	YOLO detect single	2 s	1.8 s ✓
M2	ESP32 traffic-status poll	100 ms	62 ms ✓
M2	ESP32 GPIO sync delay	1 s	0.6 s ✓
M3	Azure OCR + LBHPA	4 s	3.4 s ✓
M3	K-Means++ (10k records)	150 ms	118 ms ✓
M3	Hotspot end-to-end (K=8)	5 s	2.8 s ✓
M4	Chatbot semantic search	500 ms	310 ms ✓
M4	Whisper transcribe (5s clip)	3 s	2.1 s ✓
M4	Voice-entry finalize	5 s	3.6 s ✓
Accuracy results
Capability	Accuracy
M1 - Haversine routing (top-1)	95 % (top-2: 100 %)
M3 - Sri Lankan licence OCR field-level	91.5 % (200-licence corpus)
M3 - Officer deployment latency reduction	~60 % vs manual baseline
M4 - Chatbot intent - English	96 %
M4 - Chatbot intent - Sinhala	89.5 %
M4 - Chatbot intent - Singlish	84.5 %
M4 - Voice-entry structured extraction	87 %

Known Limitations
•	Geographic coverage - Module 1's police-station registry covers only the Western Province (46 stations); nationwide expansion needs ~400 more entries (data-curation only, no algorithmic change)
•	Languages - AttorneyWise (Module 1) and the Module 4 chatbot are strongest in English; Sinhala and Singlish need a larger corpus
•	OCR edge cases - handwritten signatures bleeding across adjacent fields and severe glare on holographic security elements account for the ~8.5 % OCR failure cases
•	Hardware - the Module 2 ESP32 polls at 500 ms; for a real intersection a sub-100 ms control loop would require push-based or MQTT integration
•	Production hardening - the current dev setup lacks automated failover, k8s autoscaling and full observability stack
•	Single supervisor - the project has only one named supervisor; a second (industry) reviewer would strengthen the work

Roadmap
•	[ ] Phase 1 (now → end of Q2 2026) - pilot with one police division and one magistrates' court
•	[ ] Phase 2 (Q3 2026) - geographic expansion to all nine provinces (~400-station registry)
•	[ ] Phase 3 (Q4 2026) - fine-tune Flan-T5 and the chatbot encoder on a Sinhala/Tamil legal corpus assembled with the Bar Association
•	[ ] Phase 4 (2027) - off-site write-only audit-log replication to a second Tier-III data centre
•	[ ] Phase 5 (2027+) - push-based ESP32 control loop using MQTT for sub-100 ms signal coordination
•	[ ] Phase 6 (2027+) - reinforcement-learning adaptive phase control replacing the current Webster-inspired allocator
•	[ ] Phase 7 (2027+) - citizen-counter-evidence sub-collection on the vault for symmetric evidence handling

Team and Contributions
Member	Student ID	Module	Email
Y.G.Y. Induwara	IT22642332	Module 1 - Citizen Safety, Vault, Court Scheduling, AttorneyWise	it22642332@my.sliit.lk

W.V.D. Lakshan	IT22560308	Module 2 - Smart Traffic Signal Coordination & ESP32	it22560308@my.sliit.lk

S.W.B.G.T. Bandara	IT22638304	Module 3 - Fine Management & Predictive Task Assignment	it22638304@my.sliit.lk

W.A.D.P. Wanniarachchi	IT22601056	Module 4 - Bilingual Chatbot & Police Voice Entry	it22601056@my.sliit.lk

A per-student contribution table with detailed empirical results is in Section 3.4 of the Group Final Report.
Git workflow
•	main branch — protected, requires PR + 1 review
•	module-1-*, module-2-*, module-3-*, module-4-* per module feature branches
•	integration - weekly merge target where cross-module hand-offs are validated

Supervisor and Acknowledgements
Supervisor: Mr. Ravi Supunya — Department of Information Technology, SLIIT
We acknowledge the unofficial conversations with serving traffic police officers, junior lawyers, court registry staff and citizens whose honest descriptions of the friction in the existing process supplied the user stories that drove most of the design decisions. We are grateful to the Sri Lanka Department of Motor Traffic for the publicly available driving-licence field standards that informed the Label-Based Heuristic Parsing Algorithm in Module 3, and to the open-source communities behind Next.js, React, TypeScript, Flask, MongoDB, OpenCV, Ultralytics YOLO, Hugging Face Transformers, Microsoft Azure AI Vision, ESP32 development tooling, Leaflet, OpenStreetMap and Google Text-to-Speech.


License
© 2026 ATPMS Group Project — Sri Lanka Institute of Information Technology.
This codebase was developed as a final-year academic dissertation in partial fulfilment of the requirements for the BSc (Hons) in Information Technology. It is not licensed for commercial use without the written permission of all four authors and SLIIT.
For academic citation, please reference:
Y.G.Y. Induwara, W.V.D. Lakshan, S.W.B.G.T. Bandara, and W.A.D.P. Wanniarachchi, "Autonomous Traffic Police Management System (ATPMS): An Integrated Citizen-Facing, Officer-Facing and Field-Level Digital Platform for the Sri Lankan Traffic-Justice Ecosystem," BSc (Hons) Dissertation, Sri Lanka Institute of Information Technology, April 2026.
