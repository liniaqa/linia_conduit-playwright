/**
 * Generic retry helper with linear back-off.
 * Used for API set-up / tear-down calls so a transient 5xx/429 from the shared
 * practice backend does not fail a UI test that has nothing to do with it.
 */
export async function retry<T>(
  fn: () => Promise<T>,
  { attempts = 3, delayMs = 500, label = 'operation' }: { attempts?: number; delayMs?: number; label?: string } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, delayMs * attempt));
    }
  }
  throw new Error(`${label} failed after ${attempts} attempts: ${String(lastError)}`);
}

/** Status codes worth retrying: throttling and server-side hiccups. */
export const isTransient = (status: number) => status === 429 || status >= 500;
