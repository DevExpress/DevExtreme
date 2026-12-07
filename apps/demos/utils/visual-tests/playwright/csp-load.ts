import { expect, type Page } from '@playwright/test';
import { mockApi } from './api-mocks';
import { collectCspViolations, prepareCspPage, trackPageActivity } from './demo-page';
import type { Demo } from './demos';

// UI widgets, viz widgets (a root <svg class="dx...">) and the new-generation widgets.
const RENDERED_WIDGET = '.dx-widget, svg[class^="dx"], .dx-cardview, .dx-pagination';

const ERROR_LINES = 8;

// A load that hangs must leave the second attempt its share of the test timeout.
const LOAD_TIMEOUT = 50000;

// Two loads may take longer than a screenshot test.
export const CSP_LOAD_TEST_TIMEOUT = 120000;

// The page is not waited for its stylesheets, as the screenshot tests do: a stylesheet blocked by the
// policy never loads, and its report is all the test needs.
async function openCspDemo(page: Page, url: string): Promise<void> {
  // Each load tracks the page anew: a load that ran out of time is still waiting with its own tracker.
  const waitForIdle = trackPageActivity(page);

  await page.goto(url);
  await waitForIdle();

  // An Angular demo shows "Loading..." in <demo-app> until the application has bootstrapped.
  if (await page.locator('demo-app').count()) {
    await page.waitForFunction(
      () => document.querySelector<HTMLElement>('demo-app')?.innerText !== 'Loading...',
      null,
      { timeout: 20000 },
    );
    await waitForIdle();
  }

  // A demo can request a resource from a timer after the page has settled.
  await page.waitForTimeout(500);
  await waitForIdle();
}

// Playwright does not limit a navigation or the wait for the page to settle, only the whole test.
async function inTime(load: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      load,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`the page has not settled in ${LOAD_TIMEOUT} ms`)), LOAD_TIMEOUT);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// The load error and up to two distinct page errors, to tell why a demo did not load.
function describeFailure(loadError: unknown, pageErrors: string[]): string {
  const errors = [
    ...(loadError ? [`load error: ${loadError instanceof Error ? loadError.message : String(loadError)}`] : []),
    ...[...new Set(pageErrors)].slice(0, 2).map((error) => `page error: ${error}`),
  ];

  return errors.map((error) => `\n${error.split('\n').slice(0, ERROR_LINES).join('\n')}`).join('');
}

// A demo without a screenshot test is still checked against the policy: it is loaded as it is, in its
// own theme and without test code, and must render a widget with no violation.
export async function checkDemoLoadUnderCsp(page: Page, demo: Demo): Promise<void> {
  const pageErrors: string[] = [];
  const path = new URL(demo.pageURL).pathname;

  page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message));
  // A blocked resource is logged as an error too; it is reported as a violation already.
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Content Security Policy')) {
      pageErrors.push(message.text());
    }
  });

  await mockApi(page);
  const violations = await collectCspViolations(page);
  await prepareCspPage(page, path, demo.clientScript);

  const load = async (): Promise<unknown> => {
    try {
      await inTime(openCspDemo(page, path));

      return null;
    } catch (error) {
      return error;
    }
  };

  let loadError = await load();

  // A failed load is retried once, and only when it came with no violation.
  if (loadError && !violations.size) {
    loadError = await load();
  }

  // A blocked resource can keep the page from loading; the violation is the reason to report then.
  expect([...violations], `CSP violations${describeFailure(loadError, pageErrors)}`).toEqual([]);

  if (loadError) {
    throw new Error(`The demo did not load${describeFailure(loadError, pageErrors)}`);
  }

  await expect(page.locator(RENDERED_WIDGET).first(), `a rendered widget${describeFailure(null, pageErrors)}`).toBeAttached();
}
