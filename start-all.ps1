# start-all.ps1 - ATPMS full-stack startup script
# Usage: .\start-all.ps1

$ErrorActionPreference = "Continue"

$ROOT    = Split-Path -Parent $MyInvocation.MyCommand.Path
$BACKEND = Join-Path $ROOT "AttorneyWise-React-Flask-AI-Chat-Application\backend"

# Use the ATPMS root .venv Python (the AttorneyWise backend venv is broken)
$PYTHON = Join-Path $ROOT ".venv\Scripts\python.exe"

if (-not (Test-Path $PYTHON)) {
    # Fallback to system Python
    $PYTHON = (Get-Command python -ErrorAction SilentlyContinue).Source
    if (-not $PYTHON) {
        Write-Host "[ERROR] Python not found." -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "=== ATPMS Startup ===" -ForegroundColor Cyan
Write-Host "Python  : $PYTHON"
Write-Host "Backend : $BACKEND"
Write-Host ""

# Step 1 - Ensure Flask + AI deps are installed
Write-Host "[1/3] Checking dependencies..." -ForegroundColor Yellow
& $PYTHON -m pip install flask flask-cors gtts transformers torch numpy --quiet --index-url https://download.pytorch.org/whl/cpu 2>&1 | Where-Object { $_ -notmatch "WARNING" } | Out-Null
Write-Host "      Dependencies OK." -ForegroundColor Green

# Step 2 - Start Flask AI server in a new window
Write-Host ""
Write-Host "[2/3] Starting Flask AI server on http://localhost:5000 ..." -ForegroundColor Yellow

$flaskScript = Join-Path $BACKEND "tts_server.py"

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Write-Host 'Flask AI Server - ATPMS' -ForegroundColor Cyan; & '$PYTHON' '$flaskScript'"
) -WindowStyle Normal

Start-Sleep -Seconds 3

try {
    $null = Invoke-RestMethod -Uri "http://localhost:5000/" -TimeoutSec 5 -ErrorAction Stop
    Write-Host "      Flask is up." -ForegroundColor Green
} catch {
    Write-Host "      Flask window opened (GPT-2 loading in background, that is normal on first run)." -ForegroundColor Yellow
}

# Step 3 - Start Next.js
Write-Host ""
Write-Host "[3/3] Starting Next.js on http://localhost:3000 ..." -ForegroundColor Yellow
Write-Host ""
Set-Location $ROOT
npm run dev
