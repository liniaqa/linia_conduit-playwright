import type { User } from '../../src/api/types';
import { expect, test } from '../../src/fixtures/test';
import { describeForReport, markKnownBug } from '../../src/utils/reporting';

/**
 * Known product bugs in User Settings (details: BUGS.md).
 * Each test asserts the CORRECT behaviour, so it FAILS (red in the reports) while the bug exists.
 *
 * These tests are READ-ONLY on purpose: they save the settings form without filling anything in.
 * The backend ignores blank values (that is BUG-04 itself), so the profile is never changed.
 * That lets them run in parallel with everything else, outside the chained "*-settings" projects,
 * and a red bug test never blocks the settings tests of the other browsers.
 */
test.describe('Known bugs – user settings', () => {
  test.describe.configure({ retries: 0 }); // a real bug won't go away on a retry
  let original: User;

  test.beforeEach(async ({ api, settingsPage }) => {
    original = await api.getCurrentUser();
    await settingsPage.open('/');
    await settingsPage.header.goToSettings();
    await expect(settingsPage.heading).toBeVisible();
  });

  test.afterEach(async ({ api }) => {
    // Only matters once BUG-04 is fixed (a blank bio would then really clear it): put it back.
    // Restore ONLY when the bio is actually empty. These tests run in parallel with the settings
    // spec, and a "bio differs" check would overwrite a bio that spec has just written (flaky!).
    const now = await api.getCurrentUser();
    if (original.bio && !now.bio) await api.updateUser({ bio: original.bio });
  });

  test('BUG-02: settings form should be pre-filled with the current profile @known-bug', async ({ settingsPage }) => {
    await describeForReport({ feature: 'User settings', story: 'Update settings', severity: 'normal' });
    await markKnownBug('BUG-02', 'Settings form opens empty instead of showing the current profile values');

    await expect(settingsPage.usernameInput, 'username is pre-filled').toHaveValue(original.username, { timeout: 5_000 });
    await expect(settingsPage.emailInput, 'email is pre-filled').toHaveValue(original.email);
  });

  test('BUG-03: top navigation should stay intact after saving settings @known-bug', async ({
    settingsPage,
    profilePage,
  }) => {
    await describeForReport({ feature: 'User settings', story: 'Update settings', severity: 'critical' });
    await markKnownBug('BUG-03', 'After saving settings the header loses Home / New Article / Settings / profile links');

    expect((await settingsPage.submit()).status()).toBe(200); // empty form = no profile change
    await expect(profilePage.page).toHaveURL(/\/profile\//);

    const header = profilePage.header;
    await expect(header.homeLink, 'Home link is still in the menu').toBeVisible({ timeout: 5_000 });
    await expect(header.newArticleLink, 'New Article link is still in the menu').toBeVisible();
    await expect(header.settingsLink, 'Settings link is still in the menu').toBeVisible();
    await expect(header.userLink(original.username), 'profile link is still in the menu').toBeVisible();
  });

  test('BUG-04: user should be able to clear the bio @known-bug', async ({ settingsPage, profilePage, api }) => {
    await describeForReport({ feature: 'User settings', story: 'Update settings', severity: 'normal' });
    await markKnownBug('BUG-04', 'Profile fields (e.g. bio) cannot be cleared – blank values are ignored');
    test.skip(!original.bio, 'Pre-condition: the account needs a bio to clear');

    await settingsPage.fillForm({ bio: '' });
    expect((await settingsPage.submit()).status()).toBe(200);
    await expect(profilePage.page).toHaveURL(/\/profile\//);

    await expect(profilePage.bio, 'bio shown on the profile is empty').toBeEmpty({ timeout: 5_000 });
    expect((await api.getCurrentUser()).bio ?? '', 'bio stored by the API is empty').toBe('');
  });
});
