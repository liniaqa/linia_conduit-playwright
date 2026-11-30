import fs from 'node:fs';
import { ENV } from '../config/env';

/** localStorage key the Conduit Angular app keeps the JWT under (verified on the live site). */
export const TOKEN_STORAGE_KEY = 'jwtToken';

interface StorageState {
  origins: { origin: string; localStorage: { name: string; value: string }[] }[];
}

/**
 * Reads the JWT from the persisted storage state so API helpers reuse the same
 * session as the browser — no extra login call per test or per worker.
 */
export function readTokenFromStorageState(file = ENV.storageStatePath): string | undefined {
  if (!fs.existsSync(file)) return undefined;
  const state = JSON.parse(fs.readFileSync(file, 'utf-8')) as StorageState;
  const origin = new URL(ENV.baseURL).origin;
  return state.origins
    .find((o) => o.origin === origin)
    ?.localStorage.find((item) => item.name === TOKEN_STORAGE_KEY)?.value;
}
