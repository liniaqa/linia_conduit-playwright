import { ConduitApi } from '../../src/api/ConduitApi';
import { FEEDS, MESSAGES } from '../../src/data/constants';
import { expect, test } from '../../src/fixtures/test';
import { describeForReport } from '../../src/utils/reporting';

/** Pre-condition: an article created through the API (`seededArticle` fixture). */
test.describe('Delete article', () => {
  test('author deletes own article and it disappears everywhere @smoke @positive', async ({
    seededArticle,
    articlePage,
    homePage,
    api,
    articleCleanup,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Delete article', severity: 'critical' });
    await articlePage.openArticle(seededArticle.slug);
    await expect(articlePage.title).toHaveText(seededArticle.title);
    await expect(articlePage.deleteButton).toBeEnabled();

    const response = await articlePage.delete();
    expect([200, 204]).toContain(response.status());
    articleCleanup.untrack(seededArticle.slug);

    await test.step('Redirects to the home page with the Global Feed selected', async () => {
      await expect(homePage.page).toHaveURL(/\/$/);
      await expect(homePage.activeFeedTab).toHaveText(FEEDS.global);
    });

    await test.step('Deleted article is not listed in the feed', async () => {
      await expect(homePage.articlePreviews.first()).toBeVisible();
      await expect(homePage.previewByTitle(seededArticle.title).root).toHaveCount(0);
    });

    await test.step('Article no longer exists in the backend', async () => {
      // expect.poll = built-in retry for eventually-consistent back-ends
      await expect.poll(async () => (await api.getArticle(seededArticle.slug)).status()).toBe(404);
    });
  });

  test('delete/edit controls are not offered on an article written by another user @negative', async ({
    api,
    currentUser,
    articlePage,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Delete article', severity: 'critical' });
    const { articles } = await api.listArticles({ limit: 20 });
    const foreign = articles.find((a) => a.author.username !== currentUser.username);
    test.skip(!foreign, 'Global feed has no article by another author');

    await articlePage.openArticle(foreign!.slug);
    await expect(articlePage.title).toHaveText(foreign!.title);
    await expect(articlePage.authorName).toHaveText(foreign!.author.username);
    await expect(articlePage.allDeleteButtons).toHaveCount(0);
    await expect(articlePage.allEditButtons).toHaveCount(0);
  });

  test('API rejects deleting an article without authentication @negative', async ({ seededArticle, request, api }) => {
    await describeForReport({ feature: 'Articles', story: 'Delete article', severity: 'critical' });
    const anonymous = new ConduitApi(request); // no token

    const response = await anonymous.deleteArticle(seededArticle.slug, { auth: false });
    expect(response.status()).toBe(401);
    expect(await response.text()).toContain(MESSAGES.unauthorized);

    const stillThere = await api.getArticle(seededArticle.slug);
    expect(stillThere.status(), 'article must survive an unauthorised delete').toBe(200);
  });
});
