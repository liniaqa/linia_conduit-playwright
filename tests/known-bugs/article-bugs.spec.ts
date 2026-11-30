import { MESSAGES } from '../../src/data/constants';
import { expect, test } from '../../src/fixtures/test';
import { describeForReport, markKnownBug } from '../../src/utils/reporting';

/**
 * Known product bugs in the article flows (details: BUGS.md).
 * Each test asserts the CORRECT behaviour, so it FAILS (red in the reports) while the bug exists.
 * A real product bug won't go away on a retry, so retries are switched off here.
 */
test.describe('Known bugs – articles', () => {
  test.describe.configure({ retries: 0 });

  test('BUG-01: clearing the title while editing should show "title can\'t be blank" @known-bug', async ({
    seededArticle,
    articlePage,
    editorPage,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Edit article', severity: 'normal' });
    await markKnownBug('BUG-01', 'Edit with blank title shows no validation error and silently keeps the old title');

    await editorPage.openForEdit(seededArticle.slug);
    await expect(editorPage.titleInput).toHaveValue(seededArticle.title);
    await editorPage.titleInput.clear();
    await editorPage.publishButton.click();

    // Correct behaviour (same as when creating an article):
    await expect(editorPage.errorMessages, 'validation message is shown').toHaveText([MESSAGES.titleBlank], { timeout: 5_000 });
    await expect(articlePage.page, 'user stays on the editor').toHaveURL(new RegExp(`/editor/${seededArticle.slug}$`));
  });

  test('BUG-05: deleting an article should ask for confirmation first @known-bug', async ({
    seededArticle,
    articlePage,
    api,
  }) => {
    await describeForReport({ feature: 'Articles', story: 'Delete article', severity: 'minor' });
    await markKnownBug('BUG-05', 'Delete Article removes the article immediately without any confirmation');

    await articlePage.openArticle(seededArticle.slug);
    // A native confirm() or an in-page dialog would both count; the user cancels it.
    articlePage.page.on('dialog', (dialog) => dialog.dismiss());
    await articlePage.deleteButton.click();
    await articlePage.page.waitForTimeout(2_000); // give a confirmation step the chance to appear

    const stillThere = await api.getArticle(seededArticle.slug);
    expect(stillThere.status(), 'article must survive until the user confirms').toBe(200);
  });

  test('BUG-06: home feed should have exactly one active tab after deleting an article @known-bug', async ({
    seededArticle,
    articlePage,
    homePage,
    articleCleanup,
  }) => {
    await describeForReport({ feature: 'Feed', story: 'Feed tabs', severity: 'trivial' });
    await markKnownBug('BUG-06', 'After a delete, a hidden empty tag tab is also marked .active on the home feed');

    await articlePage.openArticle(seededArticle.slug);
    await articlePage.delete();
    articleCleanup.untrack(seededArticle.slug);
    await expect(homePage.page).toHaveURL(/\/$/);
    await expect(homePage.activeFeedTab).toHaveText('Global Feed');

    // All .active tabs, visible or not – there should be just one.
    await expect(homePage.page.locator('.feed-toggle .nav-link.active')).toHaveCount(1, { timeout: 5_000 });
  });
});
