import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class ProfilePage extends BasePage {
  protected readonly path = '/';

  readonly userInfo: Locator;
  readonly username: Locator;
  readonly bio: Locator;
  readonly avatar: Locator;
  readonly editProfileSettingsLink: Locator;
  readonly articleTabs: Locator;

  constructor(page: Page) {
    super(page);
    this.userInfo = page.locator('.user-info');
    this.username = this.userInfo.getByRole('heading', { level: 4 });
    this.bio = this.userInfo.locator('p');
    this.avatar = this.userInfo.locator('img');
    this.editProfileSettingsLink = this.userInfo.getByRole('link', { name: /Edit Profile Settings/ });
    this.articleTabs = page.locator('.articles-toggle .nav-link');
  }

  async openProfile(username: string) {
    await this.open(`/profile/${encodeURIComponent(username)}`);
  }
}
