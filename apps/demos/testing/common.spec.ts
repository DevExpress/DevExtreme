import { expect, test as base } from '@playwright/test';
import {
  FRAMEWORKS,
  shouldRunFramework,
  shouldSkipDemo,
} from '../utils/visual-tests/matrix-test-core';
import { THEME as THEMES, getScreenshotName } from '../utils/visual-tests/helpers/theme-utils';
import { checkAccessibility, hasAccessibilityCheck } from '../utils/visual-tests/playwright/accessibility';
import { THEME } from '../utils/visual-tests/playwright/const';
import { collectCspViolations, getConsoleMessages } from '../utils/visual-tests/playwright/demo-page';
import { CSP_LOAD_TEST_TIMEOUT, checkDemoLoadUnderCsp } from '../utils/visual-tests/playwright/csp-load';
import { listDemos, loadDemo, type ListedDemo } from '../utils/visual-tests/playwright/demos';
import { knownWarnings } from './known-warnings';
import { skippedTests } from './skipped-tests';

const MAP_SERVICE = 'https://atlas.microsoft.com/';

// A resource the policy blocks can keep a demo from settling. The test then ends by its timeout before
// it checks the violations, so they are reported next to the timeout.
const test = base.extend<{ cspViolations: Set<string> }>({
  cspViolations: async ({ page }, use, testInfo) => {
    const violations = await collectCspViolations(page);

    await use(violations);

    if (testInfo.status === 'timedOut') {
      expect([...violations], 'CSP violations').toEqual([]);
    }
  },
});

Object.values(FRAMEWORKS).forEach((approach) => {
  if (!shouldRunFramework(approach)) { return; }

  const demos = listDemos(approach);
  const hasScreenshotTest = ({ demo, ignored }: ListedDemo): boolean => !ignored
    && !shouldSkipDemo(approach, demo.widgetName, demo.demoName, skippedTests);
  // The jQuery demos are also checked with axe, on the page of the screenshot test.
  const isAccessibilityChecked = ({ demo, ignored }: ListedDemo): boolean => approach === FRAMEWORKS.jquery
    && !ignored
    && hasAccessibilityCheck(demo.testName);

  test.describe(approach, () => {
    demos.filter(hasScreenshotTest).forEach((listed) => {
      const { demo } = listed;

      test(demo.testName, async ({ page, cspViolations }) => {
        const pageErrors = await loadDemo(page, demo, true);

        const consoleMessages = (await getConsoleMessages(page))
          .filter((message) => !knownWarnings.some((warning) => message.startsWith(warning)));

        // A resource the policy blocks can break the demo, so the violation is reported first.
        expect([...cspViolations], 'CSP violations').toEqual([]);
        expect(consoleMessages, 'console errors and warnings').toEqual([]);
        expect(pageErrors, 'uncaught errors in the page').toEqual([]);

        // Soft, so that a changed screenshot does not hide the accessibility violations.
        await expect.soft(page).toHaveScreenshot([getScreenshotName(`${demo.testName}.png`, THEME)]);

        if (isAccessibilityChecked(listed)) {
          await checkAccessibility(page, demo.testName);
        }
      });
    });

    demos.filter((listed) => !hasScreenshotTest(listed) && isAccessibilityChecked(listed)).forEach(({ demo }) => {
      test(`${demo.testName} accessibility`, async ({ page, context }) => {
        let demoPage = page;
        let pageErrors = await loadDemo(demoPage, demo);

        // These demos take the map from a live service. When it refuses a request, its script throws
        // and leaves the map half-built, so the demo is loaded once more.
        if (pageErrors.some((error) => error.includes(MAP_SERVICE))) {
          demoPage = await context.newPage();
          pageErrors = await loadDemo(demoPage, demo);
        }

        expect(pageErrors, 'uncaught errors in the page').toEqual([]);

        await checkAccessibility(demoPage, demo.testName);
      });
    });
  });

  // The demos without a screenshot test are only loaded under the policy. Their check does not depend
  // on the theme of the job, so it runs in fluent-next only: every framework is tested in that theme.
  if (THEME !== THEMES['fluent-next']) { return; }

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
