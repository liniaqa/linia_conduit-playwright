import { Locator } from '@playwright/test';

/** One article card in any feed (home, tag filter, profile). */
export class ArticlePreview {
  readonly title: Locator;
  readonly description: Locator;
  readonly author: Locator;
  readonly tags: Locator;
  readonly favoriteButton: Locator;

  constructor(readonly root: Locator) {
    this.title = root.locator('.preview-link h1');
    this.description = root.locator('.preview-link p');
    this.author = root.locator('.author');
    this.tags = root.locator('.tag-list li');
    this.favoriteButton = root.getByRole('button');
  }

  async tagTexts(): Promise<string[]> {
    return (await this.tags.allInnerTexts()).map((t) => t.trim());
  }
}
