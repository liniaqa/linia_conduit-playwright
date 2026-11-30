import 'dotenv/config';
import path from 'node:path';

/**
 * Single source of truth for environment-specific settings.
 * Everything can be overridden with environment variables (or a local `.env` file),
 * so the same suite runs against production, a staging copy or the local mock.
 */
const trimSlash = (url: string) => url.replace(/\/+$/, '');

export const ENV = {
  baseURL: trimSlash(process.env.BASE_URL ?? 'https://conduit.bondaracademy.com'),
  apiURL: trimSlash(process.env.API_URL ?? 'https://conduit-api.bondaracademy.com/api'),
  isCI: !!process.env.CI,
  /** Persisted, authenticated browser session produced by tests/auth.setup.ts */
  storageStatePath: path.resolve(__dirname, '../../.auth/user.json'),
  /** Username that already exists on the site (used by the "username taken" negative case) */
  existingForeignUsername: process.env.EXISTING_USERNAME ?? 'Artem Bondar',
} as const;

/**
 * Credentials are read lazily so that commands which do not need them
 * (`playwright test --list`, `tsc`) never fail.
 */
export function credentials(): { email: string; password: string } {
  const email = process.env.CONDUIT_EMAIL;
  const password = process.env.CONDUIT_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Missing CONDUIT_EMAIL / CONDUIT_PASSWORD. Copy .env.example to .env and fill them in ' +
        '(in CI, add them as repository secrets).',
    );
  }
  return { email, password };
}
