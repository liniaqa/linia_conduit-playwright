import { faker } from '@faker-js/faker';
import { FEEDS } from '../../src/data/constants';
import { buildTag } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test';
import { describeForReport } from '../../src/utils/reporting';

test.describe('Filter articles by tag', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.openAndWaitForFeed();
    await expect(homePage.feedTab(FEEDS.global)).toHaveClass(/active/);
  });

  test('clicking a popular tag shows only articles carrying that tag @smoke @positive', async ({ homePage, api }) => {
    await describeForReport({ feature: 'Feed', story: 'Filter by tag', severity: 'critical' });

    const tags = await homePage.popularTagNames();
    expect(tags.length, 'Popular Tags sidebar is populated').toBeGreaterThan(0);
    expect(tags.sort()).toEqual((await api.getTags()).sort());

    // dynamic data: a different popular tag may be exercised on every run
    const tag = faker.helpers.arrayElement(tags);
    test.info().annotations.push({ type: 'tag under test', description: tag });

    const { response, body } = await homePage.filterByTag(tag);

    await test.step('UI requested the filtered feed', async () => {
      expect(response.status()).toBe(200);
      expect(new URL(response.url()).searchParams.get('tag')).toBe(tag);
    });

    await test.step('A dedicated, active "# tag" tab is shown and Global Feed is de-selected', async () => {
      await expect(homePage.activeFeedTab).toHaveText(new RegExp(`^\\s*${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`));
      await expect(homePage.activeFeedTab.locator('i')).toHaveClass(/ion-pound/);
      await expect(homePage.feedTab(FEEDS.global)).not.toHaveClass(/active/);
    });

    await test.step('Rendered list matches the API result', async () => {
      const expected = Math.min(body.articles.length, 10);
      if (expected === 0) {
        await expect(homePage.emptyFeedMessage).toBeVisible();
        return;
      }
      await expect(homePage.articlePreviews).toHaveCount(expected);
      await expect(homePage.articlePreviews.locator('h1')).toHaveText(body.articles.map((a) => a.title));
    });

    await test.step('Every visible article carries the selected tag', async () => {
      const count = await homePage.articlePreviews.count();
      for (let i = 0; i < count; i++) {
        const tagsOnCard = (await homePage.preview(i).tagTexts()).map((t) => t.toLowerCase());
        expect(tagsOnCard, `article #${i + 1}`).toContain(tag.toLowerCase());
      }
    });
  });

  test('a tag with no articles shows the empty-state message @negative', async ({ homePage, page }) => {
    await describeForReport({ feature: 'Feed', story: 'Filter by tag', severity: 'normal' });
    const [tag] = await homePage.popularTagNames();

    // Simulate the "no results" edge case deterministically: the shared site always has data for popular tags.
    await page.route(/\/api\/articles\?.*tag=/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', json: { articles: [], articlesCount: 0 } }),
    );
    await homePage.filterByTag(tag);

    await expect(homePage.activeFeedTab).toContainText(tag);
    await expect(homePage.emptyFeedMessage).toBeVisible();
    await expect(homePage.articlePreviews).toHaveCount(0);
  });

  test('API returns no articles for a tag that does not exist @negative', async ({ api }) => {
    await describeForReport({ feature: 'Feed', story: 'Filter by tag', severity: 'minor' });
    const unknownTag = buildTag();
    const result = await api.listArticles({ tag: unknownTag });
    expect(result).toEqual({ articles: [], articlesCount: 0 });
  });
});
