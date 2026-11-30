import { Locator, Page } from '@playwright/test';

/** Top navigation bar, shared by every page. */
export class Header {
  readonly root: Locator;
  readonly brand: Locator;
  readonly homeLink: Locator;
  readonly newArticleLink: Locator;
  readonly settingsLink: Locator;
  readonly signInLink: Locator;

  constructor(page: Page) {
    this.root = page.locator('nav').first();
    this.brand = this.root.getByRole('link', { name: 'conduit' });
    this.homeLink = this.root.getByRole('link', { name: 'Home', exact: true });
    this.newArticleLink = this.root.getByRole('link', { name: /New Article/ });
    this.settingsLink = this.root.getByRole('link', { name: /Settings/ });
    this.signInLink = this.root.getByRole('link', { name: 'Sign in' });
  }

  userLink(username: string): Locator {
    return this.root.getByRole('link', { name: username });
  }

  async goToNewArticle() {
    await this.newArticleLink.click();
  }

  async goToSettings() {
    await this.settingsLink.click();
  }
}
