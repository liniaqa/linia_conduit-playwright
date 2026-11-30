import type { Article } from '../../src/api/types';
import { MESSAGES, ROUTES } from '../../src/data/constants';
import { buildArticle, uniqueId } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test';
import { attachJson, describeForReport } from '../../src/utils/reporting';

test.describe('Create new article', () => {
  test.beforeEach(async ({ editorPage }) => {
    await editorPage.open();
    await expect(editorPage.publishButton).toBeVisible();
  });

  test('publishes a new article with title, description, body and tags @smoke @positive', async ({
    editorPage,
    articlePage,
    api,
    currentUser,
    articleCleanup,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Create article', severity: 'critical' });
    const data = buildArticle();
    await attachJson('generated-article', data);
    articleCleanup.trackTitle(data.title); // cleaned up even if the test fails mid-way

    await editorPage.fillForm(data);
    await test.step('Tags are rendered as removable pills before publishing', async () => {
      await expect(editorPage.tagPills).toHaveText(data.tagList);
    });

    const response = await editorPage.publish('POST');

    // --- functional: API accepted the article ---
    expect(response.status()).toBe(201);
    const created = (await response.json()).article as Article;
    articleCleanup.track(created.slug);

    await test.step('Redirects to the new article page', async () => {
      await expect(articlePage.page).toHaveURL(new RegExp(`${ROUTES.article(created.slug)}$`));
    });

    await test.step('Article page shows exactly what was entered', async () => {
      await expect(articlePage.title).toHaveText(data.title);
      await expect(articlePage.body).toContainText(data.body.split('\n')[0]);
      await expect(articlePage.authorName).toHaveText(currentUser.username);
      // backend sorts tags and may re-case them to an existing tag → compare case-insensitively
      expect((await articlePage.tagTexts()).map((t) => t.toLowerCase()).sort()).toEqual(
        data.tagList.map((t) => t.toLowerCase()).sort(),
      );
    });

    await test.step('Author sees owner controls', async () => {
      await expect(articlePage.editButton).toBeVisible();
      await expect(articlePage.deleteButton).toBeVisible();
    });

    await test.step('Data is persisted (API + page reload)', async () => {
      const persisted = (await (await api.getArticle(created.slug)).json()).article as Article;
      expect(persisted).toMatchObject({
        title: data.title,
        description: data.description,
        body: data.body,
        author: { username: currentUser.username },
      });
      await articlePage.page.reload();
      await expect(articlePage.title).toHaveText(data.title);
    });
  });

  test('shows a validation error and does not publish when the title is empty @negative', async ({
    editorPage,
    api,
    currentUser,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Create article', severity: 'normal' });
    // unique description = a fingerprint we can search for afterwards (safe with parallel tests)
    const data = buildArticle({ title: '', description: `negative-create ${uniqueId()}` });

    await editorPage.fillForm(data);
    const response = await editorPage.publish('POST');

    expect(response.status()).toBe(422);
    expect(await response.json()).toEqual({ errors: { title: ["can't be blank"] } });
    await expect(editorPage.errorMessages).toHaveText([MESSAGES.titleBlank]);
    await expect(editorPage.page, 'user stays on the editor').toHaveURL(/\/editor$/);
    await expect(editorPage.descriptionInput, 'entered data is kept').toHaveValue(data.description);

    const recent = await api.listArticles({ author: currentUser.username, limit: 20 });
    expect(recent.articles.map((a) => a.description), 'no article was created').not.toContain(data.description);
  });

  test('rejects a title that is already used by another article @negative', async ({ editorPage, seededArticle, api }) => {
    await describeForReport({ feature: 'Articles', story: 'Create article', severity: 'normal' });
    // seededArticle (created via API) already owns this title
    const data = buildArticle({ title: seededArticle.title, description: `duplicate-title ${uniqueId()}` });

    await editorPage.fillForm(data);
    const response = await editorPage.publish('POST');

    expect(response.status()).toBe(422);
    expect(await response.json()).toEqual({ errors: { title: ['must be unique'] } });
    await expect(editorPage.errorMessages).toHaveText([MESSAGES.titleNotUnique]);
    await expect(editorPage.page, 'user stays on the editor').toHaveURL(/\/editor$/);

    const original = (await (await api.getArticle(seededArticle.slug)).json()).article;
    expect(original.description, 'existing article untouched').toBe(seededArticle.description);
  });
});
