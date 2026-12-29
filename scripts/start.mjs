import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const port = process.env.PORT || '8080';
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const nextCli = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next');

console.log(`Starting 같이 삼키면 (WithPill) on http://${host}:${port}`);

const child = spawn(process.execPath, [nextCli, 'start', '-H', host, '-p', port], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: port,
  },
});

const shutdown = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
