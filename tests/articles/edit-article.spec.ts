import type { Article } from '../../src/api/types';
import { ROUTES } from '../../src/data/constants';
import { buildArticle } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test';
import { attachJson, describeForReport } from '../../src/utils/reporting';

/** Pre-condition for every test here: an article created through the API (`seededArticle` fixture). */
test.describe('Edit article', () => {
  test.beforeEach(async ({ articlePage, seededArticle }) => {
    await articlePage.openArticle(seededArticle.slug);
    await expect(articlePage.title).toHaveText(seededArticle.title);
  });

  test('author updates title, description and body of an existing article @smoke @positive', async ({
    seededArticle,
    articlePage,
    editorPage,
    api,
    articleCleanup,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Edit article', severity: 'critical' });
    const changes = buildArticle();
    await attachJson('seeded-article', seededArticle);
    await attachJson('changes', changes);

    await articlePage.clickEdit();

    await test.step('Editor opens pre-filled with the current article', async () => {
      await expect(editorPage.page).toHaveURL(new RegExp(`${ROUTES.editArticle(seededArticle.slug)}$`));
      await expect(editorPage.titleInput).toHaveValue(seededArticle.title);
      await expect(editorPage.descriptionInput).toHaveValue(seededArticle.description);
      await expect(editorPage.bodyInput).toHaveValue(seededArticle.body);
      await expect(editorPage.tagPills).toHaveCount(seededArticle.tagList.length);
    });

    await editorPage.fillForm({ title: changes.title, description: changes.description, body: changes.body });
    const response = await editorPage.publish('PUT');
    expect(response.status()).toBe(200);
    const updated = (await response.json()).article as Article;
    // the slug is derived from the title, so it changes on edit → keep clean-up pointed at the new one
    articleCleanup.untrack(seededArticle.slug);
    articleCleanup.track(updated.slug);

    await test.step('Redirects to the (re-slugged) article page showing the new content', async () => {
      await expect(articlePage.page).toHaveURL(new RegExp(`${ROUTES.article(updated.slug)}$`));
      await expect(articlePage.title).toHaveText(changes.title);
      await expect(articlePage.body).toContainText(changes.body.split('\n')[0]);
    });

    await test.step('Changes are persisted and unchanged fields are preserved', async () => {
      const persisted = (await (await api.getArticle(updated.slug)).json()).article as Article;
      expect(persisted).toMatchObject({ title: changes.title, description: changes.description, body: changes.body });
      expect(persisted.tagList.sort()).toEqual([...seededArticle.tagList].sort());
      expect(persisted.createdAt).toBe(seededArticle.createdAt);
      expect(new Date(persisted.updatedAt).getTime()).toBeGreaterThan(new Date(seededArticle.updatedAt).getTime());
    });
  });

  // Data-integrity check. The missing validation MESSAGE for this case is tracked separately as
  // BUG-01 (tests/known-bugs/article-bugs.spec.ts), so this test stays green while BUG-01 is open.
  test('a blank title never wipes the stored article data @negative', async ({
    seededArticle,
    articlePage,
    editorPage,
    api,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Edit article', severity: 'normal' });
    await articlePage.clickEdit();
    await expect(editorPage.titleInput).toHaveValue(seededArticle.title);

    await editorPage.titleInput.clear();
    await expect(editorPage.titleInput).toHaveValue('');
    await editorPage.publish('PUT');

    // Whatever the UI does, the stored article must not end up without a title.
    await test.step('Article keeps its original title (UI)', async () => {
      await expect(articlePage.page).toHaveURL(new RegExp(`${ROUTES.article(seededArticle.slug)}$`));
      await expect(articlePage.title).toHaveText(seededArticle.title);
      await expect(articlePage.title).not.toBeEmpty();
    });

    await test.step('Article keeps its original title (API)', async () => {
      const persisted = (await (await api.getArticle(seededArticle.slug)).json()).article as Article;
      expect(persisted.title).toBe(seededArticle.title);
      expect(persisted.body).toBe(seededArticle.body);
    });
  });
});
