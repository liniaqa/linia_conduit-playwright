import { defineConfig, devices, type Project } from '@playwright/test';
import os from 'node:os';
import { ENV } from './src/config/env';

/**
 * Browsers to run. Defaults to all three; override with e.g. BROWSERS=chromium
 * or BROWSERS=chromium,firefox (CI uses a matrix, one browser per job).
 */
const ALL_BROWSERS = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
} as const;
type BrowserName = keyof typeof ALL_BROWSERS;

const browsers = (process.env.BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((b) => b.trim())
  .filter((b): b is BrowserName => b in ALL_BROWSERS);

/** Specs that mutate the shared user profile must never overlap with each other. */
const USER_MUTATING_SPECS = /settings\/.*\.spec\.ts/;

const browserProjects: Project[] = browsers.map((name) => ({
  name,
  use: { ...ALL_BROWSERS[name], storageState: ENV.storageStatePath },
  dependencies: ['setup'],
  testIgnore: USER_MUTATING_SPECS,
}));

/**
 * Settings specs run once per browser, chained one after another (chromium → firefox → webkit),
 * with a single worker, so no two tests ever edit the same account at the same time.
 */
const settingsProjects: Project[] = browsers.map((name, i) => ({
  name: `${name}-settings`,
  workers: 1,
  use: { ...ALL_BROWSERS[name], storageState: ENV.storageStatePath },
  dependencies: i === 0 ? ['setup'] : [`${browsers[i - 1]}-settings`],
  testMatch: USER_MUTATING_SPECS,
}));

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: ENV.isCI,
  retries: ENV.isCI ? 2 : 1,
  workers: ENV.isCI ? 4 : Math.max(2, Math.floor(os.cpus().length / 2)),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: 'reports/test-results',

  reporter: [
    [ENV.isCI ? 'github' : 'list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    [
      'allure-playwright',
      {
        resultsDir: 'reports/allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          BASE_URL: ENV.baseURL,
          API_URL: ENV.apiURL,
          BROWSERS: browsers.join(', '),
          NODE: process.version,
          OS: `${os.platform()} ${os.release()}`,
        },
      },
    ],
  ],

  use: {
    baseURL: ENV.baseURL,
    testIdAttribute: 'data-test',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // Traceability: full trace, screenshot and video kept only for failures/retries.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [{ name: 'setup', testMatch: /.*\.setup\.ts/ }, ...browserProjects, ...settingsProjects],
});
