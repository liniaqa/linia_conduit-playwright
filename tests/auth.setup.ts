import { expect, test as setup } from '@playwright/test';
import { ConduitApi } from '../src/api/ConduitApi';
import { credentials, ENV } from '../src/config/env';
import { Header } from '../src/pages';
import { TOKEN_STORAGE_KEY } from '../src/utils/session';

/**
 * Runs ONCE per test run (the "setup" project), before every browser project.
 * Logs in through the API (fast, no UI flakiness), injects the JWT into localStorage
 * exactly like the app does, verifies the UI recognises the session and persists it to
 * .auth/user.json. Every test then starts already authenticated.
 */
setup('authenticate and persist session', async ({ page, request }) => {
  const { email, password } = credentials();
  const user = await ConduitApi.login(request, email, password);

  await page.goto('/');
  await page.evaluate(([key, token]) => window.localStorage.setItem(key, token), [TOKEN_STORAGE_KEY, user.token]);
  await page.reload();

  // The session is only saved if the app really treats us as logged in.
  const header = new Header(page);
  await expect(header.userLink(user.username)).toBeVisible();
  await expect(header.newArticleLink).toBeVisible();
  await expect(header.signInLink).toBeHidden();

  await page.context().storageState({ path: ENV.storageStatePath });
});
