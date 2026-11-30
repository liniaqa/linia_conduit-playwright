import { Locator, Page, Response, test } from '@playwright/test';
import type { ArticleInput } from '../api/types';
import { BasePage } from './BasePage';

/** "New Article" and "Edit Article" share the same editor form. */
export class EditorPage extends BasePage {
  protected readonly path = '/editor';

  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly bodyInput: Locator;
  readonly tagInput: Locator;
  readonly tagPills: Locator;
  readonly publishButton: Locator;
  readonly errorMessages: Locator;

  constructor(page: Page) {
    super(page);
    this.titleInput = page.getByPlaceholder('Article Title');
    this.descriptionInput = page.getByPlaceholder("What's this article about?");
    this.bodyInput = page.getByPlaceholder(/Write your article/);
    this.tagInput = page.getByPlaceholder('Enter tags');
    this.tagPills = page.locator('.tag-list .tag-pill');
    this.publishButton = page.getByRole('button', { name: 'Publish Article' });
    this.errorMessages = page.locator('.error-messages li');
  }

  async openForEdit(slug: string) {
    await this.open(`/editor/${slug}`);
  }

  async addTags(tags: string[]) {
    for (const tag of tags) {
      await this.tagInput.fill(tag);
      await this.tagInput.press('Enter');
    }
  }

  /** Fills only the provided fields (undefined = leave untouched, '' = clear). */
  async fillForm(article: Partial<ArticleInput>) {
    await test.step('Fill article form', async () => {
      if (article.title !== undefined) await this.titleInput.fill(article.title);
      if (article.description !== undefined) await this.descriptionInput.fill(article.description);
      if (article.body !== undefined) await this.bodyInput.fill(article.body);
      if (article.tagList?.length) await this.addTags(article.tagList);
    });
  }

  /** Clicks "Publish Article" and returns the create (POST) / update (PUT) API response. */
  async publish(method: 'POST' | 'PUT' = 'POST'): Promise<Response> {
    // The live app POSTs to `/articles/` (trailing slash) and PUTs to `/articles/<slug>`.
    return test.step('Publish article', () =>
      this.waitForApi(method, /\/articles\/?([^/?]+)?$/, () => this.publishButton.click()),
    );
  }
}
