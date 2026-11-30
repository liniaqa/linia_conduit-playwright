import type { User } from '../../src/api/types';
import { ENV } from '../../src/config/env';
import { MESSAGES, ROUTES } from '../../src/data/constants';
import { buildBio, buildImageUrl } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test';
import { attachJson, describeForReport } from '../../src/utils/reporting';

/**
 * These tests edit the shared account, so they run serially and in their own chained
 * projects (see playwright.config.ts). The original profile is restored after each test.
 */
test.describe.configure({ mode: 'serial' });

test.describe('Update user settings', () => {
  let original: User;

  test.beforeEach(async ({ api, settingsPage }) => {
    original = await api.getCurrentUser();
    await settingsPage.open('/');
    await settingsPage.header.goToSettings(); // navigate like a user does
    await expect(settingsPage.page).toHaveURL(/\/settings$/);
    await expect(settingsPage.heading).toBeVisible();
  });

  test.afterEach(async ({ api }) => {
    // The backend ignores blank values, so only non-empty originals can be written back.
    const restore = Object.fromEntries(
      Object.entries({ image: original.image, bio: original.bio, username: original.username }).filter(([, v]) => !!v),
    );
    const response = await api.updateUser(restore);
    expect.soft(response.status(), 'profile restored').toBe(200);
  });

  test('user updates profile picture and bio @smoke @positive', async ({ settingsPage, profilePage, api }) => {
    await describeForReport({ feature: 'User settings', story: 'Update settings', severity: 'critical' });
    const changes = { image: buildImageUrl(), bio: buildBio() };
    await attachJson('settings-changes', changes);

    await settingsPage.fillForm(changes);
    const response = await settingsPage.submit();

    await test.step('API accepted the update', async () => {
      expect(response.status()).toBe(200);
      expect((await response.json()).user).toMatchObject({ ...changes, username: original.username, email: original.email });
    });

    await test.step('Redirects to own profile showing the new bio and picture', async () => {
      await expect(profilePage.page).toHaveURL(new RegExp(`${ROUTES.profile(original.username)}$`));
      await expect(profilePage.username).toHaveText(original.username);
      await expect(profilePage.bio).toHaveText(changes.bio);
      await expect(profilePage.avatar).toHaveAttribute('src', changes.image);
      await expect(profilePage.editProfileSettingsLink).toBeVisible();
    });

    await test.step('Changes persist and untouched fields are unchanged', async () => {
      const persisted = await api.getCurrentUser();
      expect(persisted).toMatchObject({ ...changes, username: original.username, email: original.email });
      await profilePage.page.reload();
      await expect(profilePage.bio).toHaveText(changes.bio);
    });
  });

  test('cannot take a username that already belongs to someone else @negative', async ({ settingsPage, api }) => {
    await describeForReport({ feature: 'User settings', story: 'Update settings', severity: 'critical' });
    test.skip(original.username === ENV.existingForeignUsername, 'Logged-in user owns the "existing" username');

    await settingsPage.fillForm({ username: ENV.existingForeignUsername });
    const response = await settingsPage.submit();

    expect(response.status()).toBe(422);
    expect(await response.json()).toEqual({ errors: { username: ['has already been taken'] } });
    await expect(settingsPage.errorMessages).toHaveText([MESSAGES.usernameTaken]);
    await expect(settingsPage.page, 'user stays on settings').toHaveURL(/\/settings$/);

    const persisted = await api.getCurrentUser();
    expect(persisted.username, 'username unchanged').toBe(original.username);
  });
});
