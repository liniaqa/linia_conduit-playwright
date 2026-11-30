import { test as base, expect } from '@playwright/test';
import { ConduitApi } from '../api/ConduitApi';
import type { Article, User } from '../api/types';
import { credentials } from '../config/env';
import { buildArticle } from '../data/factories';
import { ArticlePage, EditorPage, HomePage, ProfilePage, SettingsPage } from '../pages';
import { readTokenFromStorageState } from '../utils/session';

interface ArticleCleanup {
  /** Registers a slug to be deleted (via API) after the test, whatever its outcome. */
  track(slug: string): void;
  /** Stops tracking a slug (e.g. the test itself deleted it). */
  untrack(slug: string): void;
  /**
   * Safety net for UI-created articles: registered BEFORE publishing, so even if the test fails
   * before it learns the slug, any article of the current user with this exact title is removed.
   */
  trackTitle(title: string): void;
}

type TestFixtures = {
  homePage: HomePage;
  editorPage: EditorPage;
  articlePage: ArticlePage;
  settingsPage: SettingsPage;
  profilePage: ProfilePage;
  api: ConduitApi;
  currentUser: User;
  articleCleanup: ArticleCleanup;
  /** Article created through the API as a test pre-condition and removed afterwards. */
  seededArticle: Article;
};

type WorkerFixtures = {
  authToken: string;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // ---------- session (worker scope: resolved once per worker) ----------
  authToken: [
    async ({ playwright }, use) => {
      // Re-use the token captured by the setup project; fall back to a single API login.
      let token = readTokenFromStorageState();
      if (!token) {
        const request = await playwright.request.newContext();
        const { email, password } = credentials();
        token = (await ConduitApi.login(request, email, password)).token;
        await request.dispose();
      }
      await use(token);
    },
    { scope: 'worker' },
  ],

  api: async ({ request, authToken }, use) => {
    await use(new ConduitApi(request, authToken));
  },

  currentUser: async ({ api }, use) => {
    await use(await api.getCurrentUser());
  },

  // ---------- page objects ----------
  homePage: async ({ page }, use) => use(new HomePage(page)),
  editorPage: async ({ page }, use) => use(new EditorPage(page)),
  articlePage: async ({ page }, use) => use(new ArticlePage(page)),
  settingsPage: async ({ page }, use) => use(new SettingsPage(page)),
  profilePage: async ({ page }, use) => use(new ProfilePage(page)),

  // ---------- test data lifecycle ----------
  articleCleanup: async ({ api }, use) => {
    const slugs = new Set<string>();
    const titles = new Set<string>();
    await use({ track: (s) => slugs.add(s), untrack: (s) => slugs.delete(s), trackTitle: (t) => titles.add(t) });
    if (titles.size) {
      const me = await api.getCurrentUser();
      const { articles } = await api.listArticles({ author: me.username, limit: 50 });
      articles.filter((a) => titles.has(a.title)).forEach((a) => slugs.add(a.slug));
    }
    for (const slug of slugs) {
      const res = await api.deleteArticle(slug);
      // 404 = already gone (deleted by the test) – anything else is worth surfacing.
      expect.soft([200, 204, 404], `cleanup of ${slug}`).toContain(res.status());
    }
  },

  seededArticle: async ({ api, articleCleanup }, use) => {
    const article = await api.createArticle(buildArticle());
    articleCleanup.track(article.slug);
    await use(article);
  },
});

export { expect };
