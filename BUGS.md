# Bug Report – Conduit (conduit.bondaracademy.com)

| | |
|---|---|
| **Application** | https://conduit.bondaracademy.com (API: https://conduit-api.bondaracademy.com/api) |
| **Tested on** | 30 Nov 2026, Google Chrome (desktop), logged-in test account |
| **How found** | Exploratory testing alongside the Playwright suite. Each bug was reproduced by hand on the live site. |
| **Automation** | Every bug has a test that expects the *correct* behaviour, so it fails (red) while the bug exists. In Allure, see **Categories → Known product bugs**. Run them with `npm run test:known-bugs`. |

## Summary

| ID | Title | Severity | Priority | Area | Automated test |
|----|-------|----------|----------|------|----------------|
| [BUG-01](#bug-01) | Editing an article with a blank title shows no error and silently discards the change | Major | Medium | Articles › Edit | `tests/known-bugs/article-bugs.spec.ts` |
| [BUG-02](#bug-02) | Settings form opens empty instead of showing the current profile | Major | Medium | User settings | `tests/known-bugs/settings-bugs.spec.ts` |
| [BUG-03](#bug-03) | Top menu disappears after saving settings until the page is reloaded | Major | High | User settings / Navigation | `tests/known-bugs/settings-bugs.spec.ts` |
| [BUG-04](#bug-04) | Bio (and other profile fields) cannot be cleared | Minor | Low | User settings | `tests/known-bugs/settings-bugs.spec.ts` |
| [BUG-05](#bug-05) | Article is deleted on one click with no confirmation | Minor | Low | Articles › Delete | `tests/known-bugs/article-bugs.spec.ts` |
| [BUG-06](#bug-06) | Hidden, empty tag tab stays `.active` on the home feed after a delete | Trivial | Low | Feed | `tests/known-bugs/article-bugs.spec.ts` |

**Severity** is the impact on the user. **Priority** is how soon it should be fixed.

---

<a id="bug-01"></a>
## BUG-01: Editing an article with a blank title shows no error and silently discards the change

- **Severity / Priority:** Major / Medium
- **Reproducibility:** Always
- **Preconditions:** Logged in, and the user owns at least one article.

**Steps to reproduce**
1. Open one of your own articles and click **Edit Article**.
2. Delete all text from the **Article Title** field.
3. Click **Publish Article**.

**Expected result**
The validation message **"title can't be blank"** is shown and the user stays on the editor. This is what already happens when *creating* an article with an empty title.

**Actual result**
- No error is shown.
- The user is redirected to the article page as if the save had worked.
- The article still has its **old** title.
- The API (`PUT /api/articles/{slug}`) answers **200** and ignores the blank title.

The user is never told that the change was rejected, and validation is inconsistent between create and edit.

**Evidence:** `BUG-01` test in `tests/known-bugs/article-bugs.spec.ts`. The trace and screenshot are in the HTML report.

---

<a id="bug-02"></a>
## BUG-02: Settings form opens empty instead of showing the current profile

- **Severity / Priority:** Major / Medium
- **Reproducibility:** Always. This happens both when following the menu link and when opening `/settings` directly.
- **Preconditions:** Logged in, and the profile has a username, email and picture.

**Steps to reproduce**
1. Click **Settings** in the top menu.

**Expected result**
The Picture URL, Username, Bio and Email fields show the current values, as the RealWorld spec defines.

**Actual result**
Every field is empty, and the "New Password" field is also flagged invalid. The user cannot see the current settings and has to re-type anything they want to keep or check.

**Evidence:** `BUG-02` test in `tests/known-bugs/settings-bugs.spec.ts`.

---

<a id="bug-03"></a>
## BUG-03: Top menu disappears after saving settings until the page is reloaded

- **Severity / Priority:** Major / High
- **Reproducibility:** Always
- **Preconditions:** Logged in.

**Steps to reproduce**
1. Click **Settings**.
2. Type anything into **Short bio about you**.
3. Click **Update Settings**. The app redirects to `/profile/<username>`.
4. Look at the top menu, then click **Edit Profile Settings**.

**Expected result**
The menu still shows **Home · New Article · Settings · <username>**.

**Actual result**
- The menu shows only the **conduit** logo, and stays like that while moving around inside the app (for example back to `/settings`).
- The links only come back after a full browser reload.
- Until then the user has no menu path to "New Article" or "Settings".

**Evidence:** `docs/evidence/BUG-03-menu-missing-after-settings-save.jpg`, and the `BUG-03` test in `tests/known-bugs/settings-bugs.spec.ts`.

---

<a id="bug-04"></a>
## BUG-04: Bio (and other profile fields) cannot be cleared

- **Severity / Priority:** Minor / Low
- **Reproducibility:** Always
- **Preconditions:** Logged in, and the profile has a bio.

**Steps to reproduce**
1. Click **Settings**.
2. Leave **Short bio about you** empty. Because of BUG-02 it is already empty.
3. Click **Update Settings**.

**Expected result**
The bio is removed from the profile.

**Actual result**
- The old bio is still shown on the profile.
- The API (`PUT /api/user`) ignores empty values, and sending `"bio": ""` or `"bio": null` also leaves the old bio in place.
- Once a bio is set, the user can only replace it, never remove it.

**Evidence:** `BUG-04` test in `tests/known-bugs/settings-bugs.spec.ts`.

---

<a id="bug-05"></a>
## BUG-05: Article is deleted on one click with no confirmation

- **Severity / Priority:** Minor / Low (UX)
- **Reproducibility:** Always
- **Preconditions:** Logged in, and the user owns an article.

**Steps to reproduce**
1. Open one of your own articles.
2. Click **Delete Article**.

**Expected result**
The user is asked to confirm, for example "Are you sure you want to delete this article?", before anything is deleted.

**Actual result**
The article is deleted immediately (`DELETE /api/articles/{slug}` returns **204**) and the user is sent to the home page. A mis-click permanently loses the article.

**Evidence:** `BUG-05` test in `tests/known-bugs/article-bugs.spec.ts`.

---

<a id="bug-06"></a>
## BUG-06: Hidden, empty tag tab stays `.active` on the home feed after a delete

- **Severity / Priority:** Trivial / Low
- **Reproducibility:** Always
- **Preconditions:** Logged in, and the user owns an article.

**Steps to reproduce**
1. Open one of your own articles and click **Delete Article**. The app redirects to `/`.
2. Inspect the feed tabs in DevTools: `document.querySelectorAll('.feed-toggle .nav-link.active')`.

**Expected result**
Exactly one active tab: **Global Feed**.

**Actual result**
There are two `.active` tabs:
- "Global Feed"
- an empty `# ` tag tab whose parent `<li>` is `display:none`

Users don't see it, but it is leftover state from the tag filter. It also breaks automated tests and screen-reader semantics. It made our own delete test fail until the locator was restricted to visible tabs.

**Evidence:** `BUG-06` test in `tests/known-bugs/article-bugs.spec.ts`.

---

## Observations (behaviour by design, not bugs)

| Observation | Covered by |
|-------------|-----------|
| Article titles must be unique. A duplicate title returns `422 {"errors":{"title":["must be unique"]}}` and shows "title must be unique". | `create-article.spec.ts` (negative) |
| Tags are matched case-insensitively and re-cased to an existing tag: `qa` becomes `QA`. They are returned sorted. | Assertions compare tags case-insensitively |
| An article's slug is built from its title plus the author's user ID (`Title-Words-<userId>`), and changes whenever the title is edited. | `edit-article.spec.ts` (positive) |

## How to keep this report in sync with the code

- **When a bug is fixed:** its test turns green. Remove the `markKnownBug()` line and the `@known-bug` tag so it becomes a normal regression test, then mark the bug **Closed** here. (With `KNOWN_BUGS=expected`, the fix shows up as an *unexpected pass* instead.)
- **When a new bug is found:** add it here with the next ID, and add a `@known-bug` test in `tests/known-bugs/` that calls `markKnownBug()`.
