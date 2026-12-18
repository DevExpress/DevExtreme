import type { TestDetails } from '@playwright/test';
import { expect, test as base } from '@playwright/test';
import { DEFAULT_BROWSER_SIZE, DEFAULT_THEME } from './helpers/const';
import { logFrameStatistics } from './helpers/frameDiagnostics';
import {
  changeTheme, getTestPageUrl, openTestPage, resetPageState, type Library,
} from './helpers/testPageUtils';
import { getThemeName } from './helpers/themeUtils';

export const GOOGLE_FONTS = /^https:\/\/fonts\.googleapis\.com\//;

const ONLY_THEME_ANNOTATION = 'only-theme';

export interface TestOptions {
  theme: string;
  browserSize: [number, number];
  libraries: Library[];
}

export interface TestFixtures {
  skipOtherThemes: undefined;
}

export interface WorkerFixtures {
  frameStatistics: undefined;
}

// A test or a group for one theme only: the tag brings it into the job of that theme, and the
// annotation lets "skipOtherThemes" skip it in the folder jobs. It is details rather than a
// "test.onlyTheme" method because Playwright takes the location of a test from the caller of
// "test()", which would then be this file instead of the spec.
export const onlyTheme = (theme: string): TestDetails => ({
  tag: `@${theme}`,
  annotation: { type: ONLY_THEME_ANNOTATION, description: theme },
});

// Every test gets its own context, so nothing needs cleaning up afterward: the widgets of the
// previous test die with its page.
export const test = base.extend<TestOptions & TestFixtures, WorkerFixtures>({
  theme: [DEFAULT_THEME, { option: true }],
  browserSize: [DEFAULT_BROWSER_SIZE, { option: true }],
  libraries: [[], { option: true }],

  // eslint-disable-next-line no-empty-pattern -- Playwright reads the dependencies from the pattern
  frameStatistics: [async ({}, use) => {
    await use(undefined);
    logFrameStatistics();
  }, { scope: 'worker', auto: true }],

  // Automatic fixtures are set up before the ones a test or a hook asks for, so a skipped test
  // opens no page.
  skipOtherThemes: [async ({ theme }, use, testInfo) => {
    const onlyIn = testInfo.annotations
      .find(({ type }) => type === ONLY_THEME_ANNOTATION)?.description;

    testInfo.skip(
      onlyIn !== undefined && getThemeName(onlyIn) !== getThemeName(theme),
      `${onlyIn} only`,
    );

    await use(undefined);
  }, { auto: true }],

  page: async ({
    page, theme, browserSize, libraries,
  }, use) => {
    const [width, height] = browserSize;
    // Some tests assert nothing but that the page throws no uncaught error.
    const pageErrors: string[] = [];

    page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message));

    // Material themes fall back to their bundled Roboto instead of whatever Google Fonts serves.
    await page.context().route(GOOGLE_FONTS, (route) => route.fulfill({ contentType: 'text/css' }));

    await page.setViewportSize({ width, height });
    await openTestPage(page, getTestPageUrl(libraries));
    await changeTheme(page, theme);
    await resetPageState(page);

    await use(page);

    expect(pageErrors, 'uncaught errors in the page').toEqual([]);
  },
});

export { expect } from '@playwright/test';
