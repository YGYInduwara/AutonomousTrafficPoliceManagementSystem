# start-all.ps1 - ATPMS full-stack startup script
# Usage: .\start-all.ps1
# Starts: Unified Python Flask server (traffic+chatbot+speech) + Next.js

$ErrorActionPreference = "Continue"

$ROOT        = Split-Path -Parent $MyInvocation.MyCommand.Path
$PY_SERVER   = Join-Path $ROOT "python-server"
$BACKEND     = Join-Path $ROOT "AttorneyWise-React-Flask-AI-Chat-Application\backend"

# Use the ATPMS root .venv Python, fallback to system
$PYTHON = Join-Path $ROOT ".venv\Scripts\python.exe"
if (-not (Test-Path $PYTHON)) {
    $PYTHON = (Get-Command python -ErrorAction SilentlyContinue).Source
    if (-not $PYTHON) {
        Write-Host "[ERROR] Python not found." -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  ATPMS Unified Startup" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Python       : $PYTHON"
Write-Host "Flask Server : $PY_SERVER"
Write-Host ""

# ── Step 1: Install Python dependencies ──
Write-Host "[1/4] Installing Python dependencies..." -ForegroundColor Yellow

$reqFiles = @(
    (Join-Path $PY_SERVER "requirements.txt"),
    (Join-Path $ROOT "python-chatbot\requirements.txt")
)

foreach ($req in $reqFiles) {
    if (Test-Path $req) {
        Write-Host "      Installing from $req ..."
        & $PYTHON -m pip install -r $req --quiet 2>&1 | Where-Object { $_ -notmatch "WARNING|already satisfied" } | Out-Null
    }
}

# Also install AttorneyWise deps if backend exists
$attReq = Join-Path $ROOT "AttorneyWise-React-Flask-AI-Chat-Application\requirements.txt"
if (Test-Path $attReq) {
    Write-Host "      Installing AttorneyWise deps..."
    & $PYTHON -m pip install -r $attReq --quiet 2>&1 | Where-Object { $_ -notmatch "WARNING|already satisfied" } | Out-Null
}

Write-Host "      Dependencies OK." -ForegroundColor Green

# ── Step 2: Start Unified Python Flask Server (port 5000) ──
Write-Host ""
Write-Host "[2/4] Starting Unified Flask server (Traffic + Chatbot + Speech) on http://localhost:5000 ..." -ForegroundColor Yellow

$unifiedServer = Join-Path $PY_SERVER "server.py"

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Write-Host '=== ATPMS Unified Flask Server ===' -ForegroundColor Cyan; Set-Location '$PY_SERVER'; & '$PYTHON' '$unifiedServer'"
) -WindowStyle Normal

Start-Sleep -Seconds 4

try {
    $null = Invoke-RestMethod -Uri "http://localhost:5000/health" -TimeoutSec 5 -ErrorAction Stop
    Write-Host "      Unified server is up." -ForegroundColor Green
} catch {
    Write-Host "      Unified server starting (YOLO model loading, this is normal on first run)." -ForegroundColor Yellow
}

# ── Step 3: Start AttorneyWise TTS server (port 5001, optional) ──
Write-Host ""
Write-Host "[3/4] Starting AttorneyWise AI server (optional, port 5001) ..." -ForegroundColor Yellow

$ttsServer = Join-Path $BACKEND "tts_server.py"
if (Test-Path $ttsServer) {
    Start-Process powershell -ArgumentList @(
        "-NoExit",
        "-Command",
        "Write-Host '=== AttorneyWise AI Server ===' -ForegroundColor Cyan; Set-Location '$BACKEND'; & '$PYTHON' '$ttsServer'"
    ) -WindowStyle Normal
    Write-Host "      AttorneyWise server starting." -ForegroundColor Green
} else {
    Write-Host "      tts_server.py not found — skipping." -ForegroundColor Yellow
}

Start-Sleep -Seconds 2

# ── Step 4: Start Next.js ──
Write-Host ""
Write-Host "[4/4] Starting Next.js on http://localhost:3000 ..." -ForegroundColor Yellow
Write-Host ""
Set-Location $ROOT
npm run dev
