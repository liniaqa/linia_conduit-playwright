# Conduit E2E – Playwright + TypeScript (POM)

End-to-end test framework for **https://conduit.bondaracademy.com**, built with Playwright Test,
TypeScript and the **Page Object Model**.

## Scenarios covered

| # | Scenario | Positive | Negative / edge |
|---|----------|----------|-----------------|
| 1 | Create new article | Publish with title, description, body and tags. Checks the redirect, the rendered content, the author, the owner controls, and that the data persists (API + reload). | (a) An empty title shows "title can't be blank", the user stays on `/editor`, the typed data is kept and no article is created. (b) A duplicate title returns 422 "title must be unique" and the existing article is untouched. |
| 2 | Edit article *(seeded via API)* | The editor opens pre-filled. Title, description and body are updated. The slug is regenerated and the page redirects. API checks that changed fields persist, untouched fields keep their values and `updatedAt` moves forward. | A blank title never wipes the stored article: the original title survives in the UI and the API. The missing error message is tracked as **BUG-01**. |
| 3 | Delete article *(seeded via API)* | Delete → redirect to `/` with Global Feed active. The article is gone from the feed and the API returns 404. | (a) Edit/Delete controls are not shown on another user's article. (b) An unauthenticated API `DELETE` returns 401 and the article survives. |
| 4 | Filter articles by tag | A random popular tag is picked each run. Checks the request carries `tag=`, the active "# tag" tab, that Global Feed is de-selected, that the UI list matches the API and that every card carries the tag. | (a) Empty result (simulated with `page.route`) shows "No articles are here... yet.". (b) The API returns 0 results for a tag that doesn't exist. |
| 5 | Update user settings | Picture and bio are updated. Redirect to `/profile/<user>` showing the new values. API checks persistence and that username/email were **not** changed. | Taking an existing username (`Artem Bondar`) returns 422 "username has already been taken", the user stays on `/settings` and the username is unchanged. |

That is 13 scenario tests and 6 known-bug tests (which fail on purpose while the bugs exist) per browser, across Chromium, Firefox and WebKit, plus one auth set-up step (58 tests in total).

## Bugs found

The bugs found on the live site are written up in **[BUGS.md](BUGS.md)**, with ID, severity, priority, steps, expected/actual result and evidence. Each one also has an automated test that expects the *correct* behaviour, so **it fails while the bug exists**:

- **HTML report:** the bug tests are red, their names start with the bug ID, and each has a "known bug" annotation plus a screenshot and trace.
- **Allure report:** the **Categories** tab groups them under *"Known product bugs (see BUGS.md)"* by bug ID. Any other failure appears under *"New failures – investigate"*, so product bugs and test problems never get mixed up.
- **Bug tests don't retry**, because a real bug won't go away on a second try.

Need a green pipeline anyway, for example as a merge gate? Run with `KNOWN_BUGS=expected` (`npx cross-env KNOWN_BUGS=expected playwright test`). The bug tests are then treated as *expected to fail*. As soon as a bug is fixed, its test *unexpectedly passes* and turns the run red, which is the signal to close the bug.

Run only the bug tests with `npm run test:known-bugs`. They are in `tests/known-bugs/`. The settings bug tests are read-only: they save the form without changes, so they never touch the shared profile.

## Project structure

```
├── playwright.config.ts        # projects (setup → browsers), reporters, traces, parallelism
├── src/
│   ├── config/env.ts           # BASE_URL / API_URL / credentials (from .env or CI secrets)
│   ├── api/                    # ConduitApi (typed REST client) + DTO types
│   ├── pages/                  # Page Objects: Home, Editor, Article, Settings, Profile
│   │   └── components/         # Header, ArticlePreview (re-usable fragments)
│   ├── fixtures/test.ts        # custom `test`: page objects, api, seededArticle, auto clean-up
│   ├── data/                   # factories (faker) + constants (messages, routes)
│   └── utils/                  # retry, session (token re-use), Allure helpers
├── BUGS.md                     # bug report (BUG-01 … BUG-06) with steps, severity, evidence
├── docs/evidence/              # screenshots referenced by BUGS.md
├── tests/
│   ├── auth.setup.ts           # logs in ONCE, saves .auth/user.json
│   ├── known-bugs/             # one test per bug in BUGS.md (fails while the bug exists)
│   ├── articles/               # create / edit / delete specs
│   ├── feed/                   # filter-by-tag spec
│   └── settings/               # update-settings spec (one worker, user-mutating)
├── tools/mock-conduit/         # offline replica of the site (framework demo/dev only)
└── .github/workflows/playwright.yml
```

## Getting started

```bash
npm ci
npx playwright install --with-deps
cp .env.example .env            # then set CONDUIT_EMAIL / CONDUIT_PASSWORD
npm test                        # all browsers, in parallel
```

| Command | What it does |
|---------|--------------|
| `npm test` | Full suite on Chromium, Firefox and WebKit |
| `npm run test:chromium` | Chromium only (`BROWSERS=chromium`) |
| `npm run test:smoke` / `test:negative` | Runs only the tests tagged `@smoke` / `@negative` |
| `npm run test:known-bugs` | Runs only the tests that document bugs from BUGS.md |
| `npm run test:headed` / `test:ui` | Debug runs |
| `npm run report:html` | Opens the Playwright HTML report (`reports/html`) |
| `npm run report:allure` then `report:allure:open` | Builds and opens the Allure report |
| `npm run test:mock` | Runs against the bundled offline mock (no credentials or network needed) |
| `npm run typecheck` | Runs `tsc --noEmit` |

## Design decisions

- **Session reuse.** `auth.setup.ts` logs in through the API and injects the JWT into `localStorage`, which is what the app itself does. It checks that the UI shows the logged-in header, then saves the storage state. Every test starts authenticated. API helpers read the same token from that file, so there is **one login per run**.
- **API for preconditions and checks.** Seeding (edit/delete), clean-up and persistence checks go through `ConduitApi`. The UI is used only for the flow under test. The fixtures register every created article and delete it after the test, pass or fail.
- **Shared account safety.** Specs that mutate the profile run in separate `*-settings` projects chained Chromium → Firefox → WebKit, serially, and the original profile is restored after each test. The CI `concurrency` group stops two pipelines from editing the account at once.
- **Resilient locators.** Order of preference: role + accessible name, then placeholder, then structural CSS from the RealWorld spec. There are no XPaths and no Angular-generated classes. UI waits are tied to the real network call (`waitForApi`), started *before* the click. `expect.poll` handles eventually-consistent checks, `retry()` absorbs transient 429/5xx, and retries are 1 locally and 2 in CI.
- **Dynamic data.** `@faker-js/faker` builders for articles, tags, bios and avatars. The filter test picks a random popular tag each run. Set `FAKER_SEED` to replay a failed run's data.
- **Traceability.** Traces, screenshots and video are kept on failure and embedded in the HTML report. Allure gets Epic/Feature/Story/Severity labels plus generated-data attachments. JUnit XML is produced for CI dashboards.

## Behaviour observed on the live site (assertions are based on these)

- An empty title on create returns `422 {"errors":{"title":["can't be blank"]}}`, shown as `title can't be blank`.
- Blank fields in **updates** (article or user) are ignored by the backend. Editing a title regenerates the slug (`Title-Words-<id>`).
- Tags are matched case-insensitively and returned sorted.
- Delete has no confirmation dialog. It redirects to `/` and the article then returns 404. An unauthenticated delete returns `401 missing authorization credentials`.
- The settings form is never pre-filled. Saving redirects to `/profile/<username>`.

## CI/CD (GitHub Actions)

`.github/workflows/playwright.yml` runs on push, PR, a nightly schedule and manual dispatch (with browser and grep inputs). It type-checks, runs every browser in parallel and uploads the HTML report, the Allure report and failure traces as artifacts. It also publishes the JUnit results to the run summary and (optionally) deploys the Allure report to GitHub Pages.

Add the repository secrets **`CONDUIT_EMAIL`** and **`CONDUIT_PASSWORD`**.

## Use of AI

An AI assistant (Claude) explored the live site's DOM and API, drafted the framework, and built the offline mock. Every assertion was checked against behaviour observed on the real site. The negative tests were proven to fail by injecting a bug into the mock, and the screenshot and trace were captured as expected.
