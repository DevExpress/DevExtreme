import { readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { expect, test } from '@playwright/test';
import { FRAMEWORKS, shouldSkipDemo } from '../utils/visual-tests/matrix-test-core';
import {
  checkAccessibility,
  createAxeBuilder,
  findViolations,
  hasAccessibilityCheck,
} from '../utils/visual-tests/playwright/accessibility';
import { mockApi } from '../utils/visual-tests/playwright/api-mocks';
import { BASE_URL, THEME } from '../utils/visual-tests/playwright/const';
import {
  openDemo,
  prepareDemoPage,
  trackPageActivity,
} from '../utils/visual-tests/playwright/demo-page';
import { getDemos, loadDemo } from '../utils/visual-tests/playwright/demos';
import { skippedTests } from './skipped-tests';

const DEMOS_ROOT = join(__dirname, '..');

test.describe(FRAMEWORKS.jquery, () => {
  getDemos(FRAMEWORKS.jquery).forEach((demo) => {
    // The screenshot tests skip these demos: their map provider cannot create a WebGL context on the
    // CI agents. The rest of the demo is still checked.
    const hasPageErrors = shouldSkipDemo(FRAMEWORKS.jquery, demo.widgetName, demo.demoName, skippedTests);

    if (!hasAccessibilityCheck(demo.testName)) { return; }

    test(demo.testName, async ({ page }) => {
      const pageErrors = await loadDemo(page, demo);

      if (!hasPageErrors) {
        expect(pageErrors, 'uncaught errors in the page').toEqual([]);
      }

      await checkAccessibility(page, demo.testName);
    });
  });
});

test.describe('axe setup', () => {
  const PLANTED_REPORT_NAME = 'axe-setup-planted-violations';
  const PLANTED_REPORT_PATH = join(DEMOS_ROOT, 'testing', 'artifacts', 'axe-reports', `${PLANTED_REPORT_NAME}.md`);
  const DEMO_URL = `${BASE_URL}/apps/demos/Demos/Button/PredefinedTypes/${FRAMEWORKS.jquery}/`;

  const PLANTED_CONTRAST = 'color-contrast (serious): .planted-contrast-inside';
  const PLANTED_IMAGE = 'image-alt (critical): .planted-image-inside';

  test.beforeEach(async ({ page }) => {
    const waitForIdle = trackPageActivity(page);

    await mockApi(page);
    await prepareDemoPage(page, DEMO_URL, THEME, null);
    await openDemo(page, DEMO_URL, waitForIdle);
  });

  test.afterEach(() => rmSync(PLANTED_REPORT_PATH, { force: true }));

  test('reports only the violations planted inside the demo container', async ({ page }) => {
    await page.evaluate(() => {
      const plant = (parent: Element, place: string): void => {
        parent.insertAdjacentHTML(
          'beforeend',
          `<img class="planted-image-${place}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`
          + `<span class="planted-contrast-${place}" style="color: #777; background: #888;">planted</span>`,
        );
      };

      document.querySelectorAll('.demo-container').forEach((container) => plant(container, 'inside'));
      plant(document.body, 'outside');
    });

    expect(await findViolations(page, PLANTED_REPORT_NAME, [], false)).toEqual([PLANTED_CONTRAST, PLANTED_IMAGE]);
    expect(readFileSync(PLANTED_REPORT_PATH, 'utf8')).toContain('.planted-image-inside');

    expect(await findViolations(page, PLANTED_REPORT_NAME, ['image-alt'], false)).toEqual([PLANTED_CONTRAST]);
    expect(await findViolations(page, PLANTED_REPORT_NAME, [], true)).toEqual([PLANTED_CONTRAST]);
  });

  test('checks the page once the elements named in aria-owns exist', async ({ page }) => {
    const OWNED_ELEMENT_DELAY = 1000;

    await page.evaluate(() => {
      document.querySelector('.demo-container')
        ?.insertAdjacentHTML('beforeend', '<div class="planted-owner" aria-owns="planted-owned"></div>');
    });

    const { violations } = await createAxeBuilder(page, [], false).analyze();

    expect(violations.map(({ id }) => id)).toEqual(['aria-valid-attr-value']);

    await page.evaluate((delay) => {
      setTimeout(() => {
        document.querySelector('.demo-container')
          ?.insertAdjacentHTML('beforeend', '<span id="planted-owned">owned</span>');
      }, delay);
    }, OWNED_ELEMENT_DELAY);

    expect(await findViolations(page, PLANTED_REPORT_NAME, [], false)).toEqual([]);
  });
});
