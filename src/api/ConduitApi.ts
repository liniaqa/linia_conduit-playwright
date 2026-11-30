import { APIRequestContext, APIResponse, expect } from '@playwright/test';
import { ENV } from '../config/env';
import { isTransient, retry } from '../utils/retry';
import type { Article, ArticleInput, ArticlesResponse, User, UserUpdate } from './types';

/**
 * Thin, typed wrapper around the Conduit REST API.
 * Used for fast test pre-conditions (seeding), back-end assertions (data persistence)
 * and clean-up — never as a replacement for the UI flow under test.
 */
export class ConduitApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token?: string,
  ) {}

  private url(path: string) {
    return `${ENV.apiURL}${path}`;
  }

  private headers(auth = true): Record<string, string> {
    return auth && this.token ? { Authorization: `Token ${this.token}` } : {};
  }

  /** Sends a request and retries only on transient (429/5xx) responses. */
  private async send(
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    { data, auth = true }: { data?: unknown; auth?: boolean } = {},
  ): Promise<APIResponse> {
    return retry(
      async () => {
        const response = await this.request[method](this.url(path), { data, headers: this.headers(auth) });
        if (isTransient(response.status())) throw new Error(`${method.toUpperCase()} ${path} -> ${response.status()}`);
        return response;
      },
      { label: `${method.toUpperCase()} ${path}` },
    );
  }

  // ---------- Auth ----------
  static async login(request: APIRequestContext, email: string, password: string): Promise<User> {
    const api = new ConduitApi(request);
    const response = await api.send('post', '/users/login', { data: { user: { email, password } }, auth: false });
    expect(response.status(), `Login failed: ${await response.text()}`).toBe(200);
    return (await response.json()).user as User;
  }

  // ---------- User ----------
  async getCurrentUser(): Promise<User> {
    const response = await this.send('get', '/user');
    expect(response.ok(), await response.text()).toBeTruthy();
    return (await response.json()).user as User;
  }

  updateUser(user: UserUpdate): Promise<APIResponse> {
    return this.send('put', '/user', { data: { user } });
  }

  // ---------- Articles ----------
  async createArticle(article: ArticleInput): Promise<Article> {
    const response = await this.send('post', '/articles', { data: { article } });
    expect(response.status(), `Article seeding failed: ${await response.text()}`).toBe(201);
    return (await response.json()).article as Article;
  }

  getArticle(slug: string): Promise<APIResponse> {
    return this.send('get', `/articles/${encodeURIComponent(slug)}`);
  }

  deleteArticle(slug: string, { auth = true }: { auth?: boolean } = {}): Promise<APIResponse> {
    return this.send('delete', `/articles/${encodeURIComponent(slug)}`, { auth });
  }

  async listArticles(params: { tag?: string; author?: string; limit?: number; offset?: number } = {}): Promise<ArticlesResponse> {
    const query = new URLSearchParams({ limit: '10', offset: '0' });
    Object.entries(params).forEach(([k, v]) => v !== undefined && query.set(k, String(v)));
    const response = await this.send('get', `/articles?${query.toString()}`);
    expect(response.ok(), await response.text()).toBeTruthy();
    return (await response.json()) as ArticlesResponse;
  }

  async getTags(): Promise<string[]> {
    const response = await this.send('get', '/tags', { auth: false });
    expect(response.ok()).toBeTruthy();
    return (await response.json()).tags as string[];
  }
}
