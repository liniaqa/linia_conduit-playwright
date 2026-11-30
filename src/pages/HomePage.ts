import { Locator, Page, Response, test } from '@playwright/test';
import type { ArticlesResponse } from '../api/types';
import { MESSAGES } from '../data/constants';
import { BasePage } from './BasePage';
import { ArticlePreview } from './components/ArticlePreview';

export class HomePage extends BasePage {
  protected readonly path = '/';

  readonly feedTabs: Locator;
  readonly activeFeedTab: Locator;
  readonly popularTagsSidebar: Locator;
  readonly popularTags: Locator;
  readonly articlePreviews: Locator;
  readonly emptyFeedMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.feedTabs = page.locator('.feed-toggle .nav-link');
    // The live app keeps a hidden (display:none) "# tag" tab that is also marked .active
    // (e.g. right after deleting an article), so only the VISIBLE active tab counts.
    this.activeFeedTab = page.locator('.feed-toggle .nav-link.active').filter({ visible: true });
    this.popularTagsSidebar = page.locator('.sidebar');
    this.popularTags = this.popularTagsSidebar.locator('.tag-list a, .tag-list .tag-pill');
    // Only real article cards (the empty-state box re-uses the .article-preview class)
    this.articlePreviews = page.locator('.article-preview').filter({ has: page.locator('.preview-link') });
    this.emptyFeedMessage = page.getByText(MESSAGES.emptyFeed);
  }

  feedTab(name: string | RegExp): Locator {
    return this.feedTabs.filter({ hasText: name });
  }

  preview(index: number): ArticlePreview {
    return new ArticlePreview(this.articlePreviews.nth(index));
  }

  previewByTitle(title: string): ArticlePreview {
    return new ArticlePreview(this.articlePreviews.filter({ has: this.page.locator('h1', { hasText: title }) }));
  }

  /** Opens the home page and waits until the default (global) feed has been fetched. */
  async openAndWaitForFeed(): Promise<ArticlesResponse> {
    const response = await this.waitForApi('GET', /\/articles\?/, () => this.open());
    return (await response.json()) as ArticlesResponse;
  }

  async popularTagNames(): Promise<string[]> {
    await this.popularTags.first().waitFor();
    return (await this.popularTags.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  }

  /** Clicks a tag in the "Popular Tags" sidebar and returns the feed request the UI made. */
  async filterByTag(tag: string): Promise<{ response: Response; body: ArticlesResponse }> {
    return test.step(`Filter feed by tag "${tag}"`, async () => {
      const tagLink = this.popularTags.filter({ hasText: new RegExp(`^\\s*${escapeRegExp(tag)}\\s*$`) }).first();
      const response = await this.waitForApi('GET', /\/articles\?.*tag=/, () => tagLink.click());
      return { response, body: (await response.json()) as ArticlesResponse };
    });
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
