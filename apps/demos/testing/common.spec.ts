import { expect, test } from '@playwright/test';
import {
  FRAMEWORKS,
  shouldRunFramework,
  shouldSkipDemo,
} from '../utils/visual-tests/matrix-test-core';
import { DEFAULT_THEME_NAME, getScreenshotName } from '../utils/visual-tests/helpers/theme-utils';
import { THEME } from '../utils/visual-tests/playwright/const';
import { collectCspViolations, getConsoleMessages } from '../utils/visual-tests/playwright/demo-page';
import { CSP_LOAD_TEST_TIMEOUT, checkDemoLoadUnderCsp } from '../utils/visual-tests/playwright/csp-load';
import { listDemos, loadDemo, type ListedDemo } from '../utils/visual-tests/playwright/demos';
import { knownWarnings } from './known-warnings';
import { skippedTests } from './skipped-tests';

Object.values(FRAMEWORKS).forEach((approach) => {
  if (!shouldRunFramework(approach)) { return; }

  const demos = listDemos(approach);
  const hasScreenshotTest = ({ demo, ignored }: ListedDemo): boolean => !ignored
    && !shouldSkipDemo(approach, demo.widgetName, demo.demoName, skippedTests);

  test.describe(approach, () => {
    demos.filter(hasScreenshotTest).forEach(({ demo }) => {
      test(demo.testName, async ({ page }) => {
        const cspViolations = await collectCspViolations(page);
        const pageErrors = await loadDemo(page, demo, true);

        const consoleMessages = (await getConsoleMessages(page))
          .filter((message) => !knownWarnings.some((warning) => message.startsWith(warning)));

        // A resource the policy blocks can break the demo, so the violation is reported first.
        expect([...cspViolations], 'CSP violations').toEqual([]);
        expect(consoleMessages, 'console errors and warnings').toEqual([]);
        expect(pageErrors, 'uncaught errors in the page').toEqual([]);

        await expect(page).toHaveScreenshot([getScreenshotName(`${demo.testName}.png`, THEME)]);
      });
    });
  });

  // The demos without a screenshot test are only loaded under the policy. Their check does not depend
  // on the theme of the job, so it runs in the default theme only.
  if (THEME !== DEFAULT_THEME_NAME) { return; }

  test.describe(`${approach} CSP`, () => {
    // The test retries a failed load itself; a violation must fail, not pass on a retry as flaky.
    test.describe.configure({ retries: 0, timeout: CSP_LOAD_TEST_TIMEOUT });

    demos.filter((listed) => !hasScreenshotTest(listed)).forEach(({ demo }) => {
      test(demo.testName, async ({ page }) => {
        await checkDemoLoadUnderCsp(page, demo);
      });
    });
  });
});
