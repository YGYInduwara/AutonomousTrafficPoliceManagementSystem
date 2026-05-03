const { spawn } = require('child_process');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const npmCommand = 'npm';

const children = [];
let shuttingDown = false;

function startProcess(name, command, args, cwd) {
  const child = process.platform === 'win32'
    ? spawn([command, ...args].join(' '), {
        cwd,
        stdio: 'inherit',
        shell: true,
      })
    : spawn(command, args, {
        cwd,
        stdio: 'inherit',
        shell: false,
      });

  child.on('error', (error) => {
    console.error(`[${name}] Failed to start.`);
    console.error(error.message);
    shutdown(1);
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) {
      return;
    }

    if (signal) {
      console.log(`[${name}] stopped with signal ${signal}`);
    } else if ((code ?? 0) !== 0) {
      console.log(`[${name}] exited with code ${code}`);
    }

    shutdown(code ?? 0);
  });

  children.push(child);
}

function shutdown(exitCode) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }

  setTimeout(() => process.exit(exitCode), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startProcess('frontend', npmCommand, ['run', 'dev:web'], repoRoot);
startProcess('backend', npmCommand, ['run', 'dev:backend'], repoRoot);
