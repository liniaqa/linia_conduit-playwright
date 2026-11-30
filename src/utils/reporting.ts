import { test } from '@playwright/test';
import * as allure from 'allure-js-commons';

type Severity = 'blocker' | 'critical' | 'normal' | 'minor' | 'trivial';

/** Adds Allure behaviour labels so the report can be browsed by Epic → Feature → Story. */
export async function describeForReport(meta: { feature: string; story: string; severity?: Severity }) {
  await allure.epic('Conduit E2E');
  await allure.feature(meta.feature);
  await allure.story(meta.story);
  await allure.severity(meta.severity ?? 'normal');
}

/** Attaches JSON (e.g. generated test data or an API body) to the current test in both reports. */
export async function attachJson(name: string, data: unknown) {
  await allure.attachment(name, JSON.stringify(data, null, 2), 'application/json');
}

/**
 * Marks the running test as documenting a known product bug (see BUGS.md).
 * The test asserts the CORRECT behaviour, so while the bug exists it FAILS and shows up
 * in the HTML / Allure report as a red test whose name starts with the bug ID.
 *
 * Need a green pipeline anyway (e.g. as a merge gate)? Run with KNOWN_BUGS=expected:
 * the bug tests are then treated as "expected to fail" (test.fail) and the run stays green,
 * but they turn red as soon as a bug is fixed, so the bug can be closed.
 */
export async function markKnownBug(id: string, summary: string) {
  if (process.env.KNOWN_BUGS === 'expected') test.fail(true, `${id} – ${summary}`);
  test.info().annotations.push({ type: 'known bug', description: `${id}: ${summary} (see BUGS.md)` });
  await allure.label('bug', id);
  await allure.tag('known-bug');
  await allure.description(`**${id}** – ${summary}. This test fails while the bug exists. See BUGS.md.`);
}
