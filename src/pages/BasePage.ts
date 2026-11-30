import { Page, Response, test } from '@playwright/test';
import { ENV } from '../config/env';
import { Header } from './components/Header';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/**
 * Common behaviour shared by every page object.
 * Locator strategy (in order of preference): role + accessible name → placeholder/label → stable
 * structural CSS from the RealWorld spec. No brittle XPaths or auto-generated Angular classes.
 */
export abstract class BasePage {
  readonly header: Header;

  constructor(readonly page: Page) {
    this.header = new Header(page);
  }

  /** Path of the page, used by `open()`. */
  protected abstract readonly path: string;

  async open(path = this.path): Promise<void> {
    await test.step(`Open ${path}`, async () => {
      await this.page.goto(path);
    });
  }

  /**
   * Waits for a specific backend call made by the UI. Starting the wait *before*
   * the triggering action (see `trigger`) removes timing-based flakiness.
   */
  async waitForApi(method: HttpMethod, pathPattern: RegExp, trigger: () => Promise<unknown>): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (res) =>
          res.request().method() === method &&
          res.url().startsWith(ENV.apiURL) &&
          pathPattern.test(new URL(res.url()).pathname + new URL(res.url()).search),
      ),
      trigger(),
    ]);
    return response;
  }
}
