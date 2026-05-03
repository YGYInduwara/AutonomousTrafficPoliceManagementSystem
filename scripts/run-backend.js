const { spawnSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const repoRoot = path.resolve(__dirname, '..');
const backendDir = path.join(repoRoot, 'python-server');
const serverScript = path.join(backendDir, 'server.py');

if (!fs.existsSync(serverScript)) {
  console.error(`[backend] Could not find server file: ${serverScript}`);
  process.exit(1);
}

const candidates = [
  process.env.PYTHON_PATH
    ? { command: process.env.PYTHON_PATH, args: [] }
    : null,
  {
    command: 'C:/Users/Lenovo/AppData/Local/Programs/Python/Python312/python.exe',
    args: [],
  },
  { command: 'py', args: ['-3.12'] },
  { command: 'python', args: [] },
  { command: 'python3', args: [] },
].filter(Boolean);

function canRunPython(candidate) {
  const result = spawnSync(candidate.command, [...candidate.args, '--version'], {
    stdio: 'ignore',
    shell: false,
  });

  return !result.error && result.status === 0;
}

const selectedPython = candidates.find(canRunPython);

if (!selectedPython) {
  console.error('[backend] Python interpreter not found. Set PYTHON_PATH or install Python 3.12.');
  process.exit(1);
}

console.log(`[backend] Using Python: ${selectedPython.command}`);

const child = spawn(selectedPython.command, [...selectedPython.args, serverScript], {
  cwd: backendDir,
  stdio: 'inherit',
  shell: false,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

child.on('error', (error) => {
  console.error('[backend] Failed to start Python server.');
  console.error(error.message);
  process.exit(1);
});
