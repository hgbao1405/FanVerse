import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const node = process.execPath;
const compiler = spawn(
  node,
  [
    resolve(root, '../../node_modules/typescript/bin/tsc'),
    '-p',
    'tsconfig.build.json',
    '--watch',
    '--preserveWatchOutput',
  ],
  { cwd: root, stdio: ['inherit', 'pipe', 'inherit'] },
);

let runtime;
let started = false;
let output = '';
compiler.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  output += chunk.toString();
  if (!started && /Watching for file changes/i.test(output)) {
    started = true;
    runtime = spawn(node, ['--env-file=../../.env', '--watch', 'dist/main.js'], {
      cwd: root,
      stdio: 'inherit',
    });
  }
});

function stop() {
  compiler.kill();
  runtime?.kill();
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
compiler.on('exit', (code) => {
  if (code && code !== 0) process.exitCode = code;
  runtime?.kill();
});
