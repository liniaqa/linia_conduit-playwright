import { Locator, Page, Response, test } from '@playwright/test';
import { BasePage } from './BasePage';

export class ArticlePage extends BasePage {
  protected readonly path = '/';

  readonly banner: Locator;
  readonly title: Locator;
  readonly authorName: Locator;
  readonly body: Locator;
  readonly tags: Locator;
  /** Edit/Delete controls are rendered twice (banner + under the body); the banner copy is used. */
  readonly editButton: Locator;
  readonly deleteButton: Locator;
  readonly allEditButtons: Locator;
  readonly allDeleteButtons: Locator;

  constructor(page: Page) {
    super(page);
    this.banner = page.locator('.banner');
    this.title = this.banner.getByRole('heading', { level: 1 });
    this.authorName = this.banner.locator('.author');
    this.body = page.locator('.article-content');
    this.tags = page.locator('.article-content .tag-list li');
    this.allEditButtons = page.getByRole('link', { name: 'Edit Article' });
    this.allDeleteButtons = page.getByRole('button', { name: 'Delete Article' });
    this.editButton = this.allEditButtons.first();
    this.deleteButton = this.allDeleteButtons.first();
  }

  async openArticle(slug: string) {
    await this.open(`/article/${slug}`);
  }

  async tagTexts(): Promise<string[]> {
    return (await this.tags.allInnerTexts()).map((t) => t.trim());
  }

  async clickEdit() {
    await test.step('Click "Edit Article"', () => this.editButton.click());
  }

  async delete(): Promise<Response> {
    return test.step('Click "Delete Article"', () =>
      this.waitForApi('DELETE', /\/articles\/[^/?]+$/, () => this.deleteButton.click()),
    );
  }
}
