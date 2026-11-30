/**
 * Runs the full suite against the offline mock (tools/mock-conduit) — handy for framework
 * development or demos where the real site is unreachable. Extra CLI args are forwarded
 * to `playwright test`, e.g. `npm run test:mock -- --grep @smoke`.
 */
import { spawn } from 'node:child_process';

const PORT = process.env.MOCK_PORT ?? '4200';
const env = {
  ...process.env,
  BASE_URL: `http://localhost:${PORT}`,
  API_URL: `http://localhost:${PORT}/api`,
  CONDUIT_EMAIL: 'qa@mock.test',
  CONDUIT_PASSWORD: 'mock-pass',
  MOCK_EMAIL: 'qa@mock.test',
  MOCK_PASSWORD: 'mock-pass',
  BROWSERS: process.env.BROWSERS ?? 'chromium',
};

const server = spawn(process.execPath, ['tools/mock-conduit/server.mjs', PORT], { env, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 800));

const run = spawn('npx', ['playwright', 'test', ...process.argv.slice(2)], { env, stdio: 'inherit', shell: true });
run.on('exit', (code) => {
  server.kill();
  process.exit(code ?? 1);
});
