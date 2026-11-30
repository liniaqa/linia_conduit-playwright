import { Locator, Page, Response, test } from '@playwright/test';
import type { UserUpdate } from '../api/types';
import { BasePage } from './BasePage';

/**
 * NOTE (observed on the live site): the settings form is NOT pre-filled with the current
 * values, and blank fields are ignored by the backend. Tests therefore fill only the fields
 * they intend to change and verify that the untouched fields keep their values.
 */
export class SettingsPage extends BasePage {
  protected readonly path = '/settings';

  readonly heading: Locator;
  readonly imageInput: Locator;
  readonly usernameInput: Locator;
  readonly bioInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly updateButton: Locator;
  readonly logoutButton: Locator;
  readonly errorMessages: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Your Settings' });
    this.imageInput = page.getByPlaceholder('URL of profile picture');
    this.usernameInput = page.getByPlaceholder('Username');
    this.bioInput = page.getByPlaceholder('Short bio about you');
    this.emailInput = page.getByPlaceholder('Email');
    this.passwordInput = page.getByPlaceholder('New Password');
    this.updateButton = page.getByRole('button', { name: 'Update Settings' });
    this.logoutButton = page.getByRole('button', { name: /logout/i });
    this.errorMessages = page.locator('.error-messages li');
  }

  async fillForm(user: UserUpdate) {
    await test.step('Fill settings form', async () => {
      if (user.image !== undefined) await this.imageInput.fill(user.image);
      if (user.username !== undefined) await this.usernameInput.fill(user.username);
      if (user.bio !== undefined) await this.bioInput.fill(user.bio);
      if (user.email !== undefined) await this.emailInput.fill(user.email);
      if (user.password !== undefined) await this.passwordInput.fill(user.password);
    });
  }

  /** Clicks "Update Settings" and returns the PUT /user response. */
  async submit(): Promise<Response> {
    return test.step('Click "Update Settings"', () =>
      this.waitForApi('PUT', /\/user$/, () => this.updateButton.click()),
    );
  }
}
