# ──────────────────────────────────────────────────────────────────────────────
#  ATPMS — First-Time Setup Script
#  Run this ONCE after cloning the repository, before running start-all.ps1
#
#  Usage:
#    Right-click setup.ps1 → "Run with PowerShell"
#    OR in a terminal:  .\setup.ps1
# ──────────────────────────────────────────────────────────────────────────────

$ErrorActionPreference = "Stop"
$ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path

function Write-Step  { param($n, $msg) Write-Host "`n[$n] $msg" -ForegroundColor Cyan }
function Write-OK    { param($msg)     Write-Host "    OK  $msg" -ForegroundColor Green }
function Write-Warn  { param($msg)     Write-Host "    WARN  $msg" -ForegroundColor Yellow }
function Write-Fail  { param($msg)     Write-Host "    FAIL  $msg" -ForegroundColor Red }

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  ATPMS — First-Time Setup" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan

# ── 1. Check Node.js ─────────────────────────────────────────────────────────
Write-Step "1/6" "Checking Node.js..."
try {
    $nodeVer = node --version 2>&1
    $nodeMajor = [int]($nodeVer -replace 'v(\d+).*','$1')
    if ($nodeMajor -lt 18) {
        Write-Fail "Node.js $nodeVer found but v18 or higher is required."
        Write-Host "    Download from: https://nodejs.org/en/download" -ForegroundColor Yellow
        exit 1
    }
    Write-OK "Node.js $nodeVer"
} catch {
    Write-Fail "Node.js not found. Please install Node.js v18+ from https://nodejs.org/en/download"
    exit 1
}

# ── 2. Check Python ───────────────────────────────────────────────────────────
Write-Step "2/6" "Checking Python..."
$PYTHON = $null
foreach ($cmd in @("python", "python3", "py")) {
    try {
        $ver = & $cmd --version 2>&1
        if ($ver -match "Python (\d+)\.(\d+)") {
            $major = [int]$Matches[1]; $minor = [int]$Matches[2]
            if ($major -eq 3 -and $minor -ge 8) {
                $PYTHON = (Get-Command $cmd -ErrorAction SilentlyContinue).Source
                Write-OK "Python $ver  ($PYTHON)"
                break
            }
        }
    } catch { }
}
if (-not $PYTHON) {
    Write-Fail "Python 3.8+ not found. Please install from https://www.python.org/downloads/"
    exit 1
}

# ── 3. Install Node.js dependencies ──────────────────────────────────────────
Write-Step "3/6" "Installing Node.js packages (npm install)..."
Set-Location $ROOT
try {
    npm install --legacy-peer-deps 2>&1 | Tee-Object -Variable npmOutput | Out-Null
    Write-OK "npm packages installed."
} catch {
    Write-Fail "npm install failed: $_"
    exit 1
}

# ── 4. Create Python virtual environment ──────────────────────────────────────
Write-Step "4/6" "Setting up Python virtual environment (.venv)..."
$VENV = Join-Path $ROOT ".venv"
if (Test-Path $VENV) {
    Write-Warn ".venv already exists — skipping creation."
} else {
    & $PYTHON -m venv $VENV
    Write-OK ".venv created at $VENV"
}

$VENV_PYTHON = Join-Path $VENV "Scripts\python.exe"
if (-not (Test-Path $VENV_PYTHON)) {
    Write-Fail "Virtual environment python not found at $VENV_PYTHON"
    exit 1
}

# ── 5. Install Python packages ─────────────────────────────────────────────
Write-Step "5/6" "Installing Python packages into .venv..."
Write-Host "    (This may take a few minutes on first run — torch, ultralytics, etc. are large)" -ForegroundColor Gray

# Install from requirements files first
$reqFiles = @(
    (Join-Path $ROOT "python-server\requirements.txt"),
    (Join-Path $ROOT "python-chatbot\requirements.txt"),
    (Join-Path $ROOT "AttorneyWise-React-Flask-AI-Chat-Application\requirements.txt")
)

foreach ($req in $reqFiles) {
    if (Test-Path $req) {
        Write-Host "    Installing from $req ..." -ForegroundColor Gray
        try {
            & $VENV_PYTHON -m pip install -r $req --quiet
        } catch {
            Write-Warn "Some packages from $req may have failed."
        }
    }
}

# Install additional packages not in requirements
$pipPackages = @(
    "flask",
    "flask-cors",
    "gtts",
    "transformers",
    "sentencepiece",
    "numpy",
    "scipy",
    "torch",
    "--index-url https://download.pytorch.org/whl/cpu"
)

# Build the pip install command as a single string so the --index-url flag applies
$pipArgs = @("-m", "pip", "install", "--upgrade") + $pipPackages
try {
    & $VENV_PYTHON @pipArgs
    Write-OK "Python packages installed."
} catch {
    Write-Warn "Some Python packages may have failed. Check output above."
    Write-Warn "You can retry manually: .\.venv\Scripts\python.exe -m pip install flask flask-cors gtts transformers torch numpy"
}

# ── 6. Set up .env.local ──────────────────────────────────────────────────────
Write-Step "6/6" "Checking .env.local..."
$envFile    = Join-Path $ROOT ".env.local"
$envExample = Join-Path $ROOT ".env.local.example"

if (Test-Path $envFile) {
    Write-OK ".env.local already exists — not overwritten."
} elseif (Test-Path $envExample) {
    Copy-Item $envExample $envFile
    Write-Warn ".env.local created from template. YOU MUST fill in all values before starting the app."
    Write-Host "    Edit file: $envFile" -ForegroundColor Yellow
} else {
    Write-Warn ".env.local.example not found. Create .env.local manually with the required keys."
}

# ── Done ──────────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Setup complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Next steps:" -ForegroundColor White
Write-Host "  1. Open .env.local and fill in all required values." -ForegroundColor Yellow
Write-Host "     (MongoDB URI, JWT secret, Azure Vision key, SMTP, SMS, etc.)" -ForegroundColor Gray
Write-Host ""
Write-Host "  2. Run the app:" -ForegroundColor Yellow
Write-Host "     .\start-all.ps1" -ForegroundColor White
Write-Host ""
