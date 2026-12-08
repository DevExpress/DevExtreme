import { existsSync, readFileSync } from 'fs';
import { glob } from 'glob';
import { join } from 'path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  FRAMEWORKS,
  globalReadFrom,
  settings,
  shouldRunTestAtIndex,
  shouldRunTestExplicitlyInternal,
  updateConfig,
} from '../matrix-test-core';
import { getScreenshotName } from '../helpers/theme-utils';
import { getTestGlobalsScriptPath } from '../test-globals-bundle';
import { mockApi } from './api-mocks';
import { BASE_URL, THEME } from './const';
import {
  addStyles, getVendorVizWidgets, openDemo, prepareDemoPage, runTestCode, trackPageActivity, waitForDemo,
} from './demo-page';

interface Viewport { width: number; height: number }

const DEMOS_ROOT = join(__dirname, '..', '..', '..', 'Demos');

// Tests are selected by name with --grep, so the command line holds no demo masks.
updateConfig({ verbose: false });

// The framework of the job: jQuery, React, Vue or Angular.
const frameworksByKey: Record<string, string> = FRAMEWORKS;
const currentFramework: string = frameworksByKey[(settings.targetFramework ?? 'jquery').toLowerCase()];

if (!currentFramework) {
  throw new Error(`Unknown framework in CONSTEL: ${settings.targetFramework}`);
}

const testGlobalsPath = getTestGlobalsScriptPath(currentFramework);
const testGlobals = testGlobalsPath ? readFileSync(testGlobalsPath, 'utf8') : null;
const vendorVizWidgets = getVendorVizWidgets(currentFramework);

// Styles that keep some demos stable in a screenshot.
const getDemoStyles = (name: string): string => {
  switch (name) {
    case 'Common-EditorAppearanceVariants':
      return '.dx-toast-wrapper { display: none !important; }';
    case 'DataGrid-VirtualScrolling':
    case 'DataGrid-StatePersistence':
      return '.dx-scrollable-scroll { visibility: visible !important; }';
    default:
      return '';
  }
};

// A job takes a part of the demos by their place in the sorted list of all widget test demos, so
// the split does not depend on the order in which a worker loads the test files.
const DESCRIBE_RE = /describeManualTest\(\s*'(\w+)',\s*'(\w+)'/g;

const manualTestDemos = Array.from(new Set(glob
  .sync('testing/widgets/**/*.spec.ts', { cwd: join(DEMOS_ROOT, '..') })
  .flatMap((file) => Array.from(
    readFileSync(join(DEMOS_ROOT, '..', file), 'utf8').matchAll(DESCRIBE_RE),
    ([, widget, demo]) => `${widget}-${demo}`,
  )))).sort();

const getShardIndex = (name: string): number => {
  const index = manualTestDemos.indexOf(name);

  if (index < 0) {
    throw new Error(`describeManualTest must take the widget and the demo as string literals: ${name}`);
  }

  return index + 1;
};

// A screenshot waits until the page has settled: no pending request, no script animation, no
// visible load panel.
const settlers = new WeakMap<Page, () => Promise<void>>();

async function openManualDemo(page: Page, widget: string, demo: string): Promise<void> {
  const demoDir = join(DEMOS_ROOT, widget, demo);
  const url = `${BASE_URL}/apps/demos/Demos/${widget}/${demo}/${currentFramework}/`;
  const clientScript = globalReadFrom(demoDir, 'client-script.js', null);
  const testCode = globalReadFrom(demoDir, 'test-code.js', null);
  const demoStyles = getDemoStyles(`${widget}-${demo}`);
  const waitForIdle = trackPageActivity(page);

  settlers.set(page, waitForIdle);

  await mockApi(page);
  await prepareDemoPage(page, url, THEME, clientScript, testGlobals, vendorVizWidgets);

  if (demoStyles) {
    // An init script, so that the style survives a test that reloads the page.
    await page.addInitScript({ content: `(${addStyles.toString()})(${JSON.stringify(demoStyles)}, 'append');` });
  }

  await openDemo(page, url, waitForIdle);

  if (testCode) {
    await runTestCode(page, testCode);
  }

  await waitForIdle();

  // Each test starts with the mouse in the corner of the page, away from the demo.
  await page.mouse.move(1, 1);
}

// Registers the tests of one demo in the framework of the job (CONSTEL) and opens the demo before
// each test in a window of the given size.
export function describeManualTest(
  widget: string,
  demo: string,
  viewport: Viewport,
  body: () => void,
): void {
  const name = `${widget}-${demo}`;

  // A demo without a version in this framework is skipped; a misspelt one must not be.
  if (!existsSync(join(DEMOS_ROOT, widget, demo))) {
    throw new Error(`There is no demo Demos/${widget}/${demo}`);
  }

  if (!existsSync(join(DEMOS_ROOT, widget, demo, currentFramework))
    || !shouldRunTestAtIndex(getShardIndex(name))
    || (settings.explicitTests && !shouldRunTestExplicitlyInternal(currentFramework, widget, demo))) {
    return;
  }

  test.describe(currentFramework, () => {
    test.describe(name, () => {
      let pageErrors: string[] = [];

      test.use({ viewport });

      test.beforeEach(async ({ page }) => {
        pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message));

        await openManualDemo(page, widget, demo);
      });

      // An uncaught error in the page fails the test.
      test.afterEach(() => {
        expect(pageErrors, 'uncaught errors in the page').toEqual([]);
      });

      body();
    });
  });
}

const resolveLocator = (page: Page, element?: Locator | string): Locator | null => {
  if (typeof element === 'string') {
    return page.locator(element);
  }

  return element ?? null;
};

// An element that outgrows the viewport is shot from its start to the edge of the viewport; the
// Playwright element screenshot would stitch the whole element instead.
const clipToViewport = async (
  page: Page,
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number } | null> => {
  const box = await locator.boundingBox();

  if (!box) {
    return null;
  }

  const viewport = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  }));

  if (box.width <= viewport.width && box.height <= viewport.height) {
    return null;
  }

  await locator.evaluate((element) => {
    element.scrollIntoView({ block: 'start', inline: 'start' });
  });

  const scrolled = await locator.boundingBox() ?? box;
  const x = Math.max(scrolled.x, 0);
  const y = Math.max(scrolled.y, 0);

  return {
    x,
    y,
    width: Math.min(scrolled.width, viewport.width - x),
    height: Math.min(scrolled.height, viewport.height - y),
  };
};

// Fixes the current date of the page after the demo has opened, through the MockDate every page gets.
// The page and the tests run in the same time zone, so the time stamp means the same date there.
export async function mockDate(page: Page, date: Date): Promise<void> {
  await page.evaluate((time) => {
    (window as unknown as { MockDate: { set: (value: number) => void } }).MockDate.set(time);
  }, date.getTime());
}

// Reloads the demo and waits for it as for a demo just opened.
export async function reloadDemo(page: Page): Promise<void> {
  const waitForIdle = settlers.get(page);

  if (!waitForIdle) {
    throw new Error('reloadDemo needs a demo opened by describeManualTest');
  }

  await page.reload();
  await waitForDemo(page, waitForIdle);
}

// Waits until the page has settled after an action: Playwright may act while a widget is still
// re-rendering.
export async function waitForSettled(page: Page): Promise<void> {
  await settlers.get(page)?.();

  // An overlay shows and hides with a CSS transition, which no animation frame reports.
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'
    || animation.effect?.getTiming().iterations === Infinity));
}

// Compares the viewport, or the given element, with "<name> (<theme>).png" in the etalons folder
// next to the test. A difference does not stop the test, so one run shows every step that differs.
export async function testScreenshot(
  page: Page,
  screenshotName: string,
  element?: Locator | string,
): Promise<void> {
  const name = getScreenshotName(screenshotName, THEME);
  const locator = resolveLocator(page, element);

  await waitForSettled(page);

  if (!locator) {
    await expect.soft(page).toHaveScreenshot([name]);
    return;
  }

  const clip = await clipToViewport(page, locator);

  if (clip) {
    await expect.soft(page).toHaveScreenshot([name], { clip });
    return;
  }

  await expect.soft(locator).toHaveScreenshot([name]);
}

interface DragOptions {
  // The point to press, from the left top corner of the element; a negative value counts from the
  // right or bottom edge. The center by default.
  offsetX?: number;
  offsetY?: number;
  steps?: number;
}

const DRAG_STEPS = 10;

const pointWithin = async (
  locator: Locator,
  offsetX?: number,
  offsetY?: number,
): Promise<{ x: number; y: number }> => {
  await locator.scrollIntoViewIfNeeded();

  const box = await locator.boundingBox();

  if (!box) {
    throw new Error(`${locator.toString()} has no box to point at`);
  }

  const within = (size: number, offset?: number): number => {
    if (offset === undefined) {
      return size / 2;
    }

    return offset < 0 ? size + offset : offset;
  };

  return {
    x: Math.round(box.x + within(box.width, offsetX)),
    y: Math.round(box.y + within(box.height, offsetY)),
  };
};

// Drags the element by the given distance with the mouse, in steps.
export async function drag(
  page: Page,
  locator: Locator,
  deltaX: number,
  deltaY: number,
  { offsetX, offsetY, steps = DRAG_STEPS }: DragOptions = {},
): Promise<void> {
  const start = await pointWithin(locator, offsetX, offsetY);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + deltaX, start.y + deltaY, { steps });
  await page.mouse.up();
}

// Drags the element onto the center of the target with the mouse, in steps.
export async function dragToElement(
  page: Page,
  locator: Locator,
  target: Locator,
  { offsetX, offsetY, steps = DRAG_STEPS }: DragOptions = {},
): Promise<void> {
  const start = await pointWithin(locator, offsetX, offsetY);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();

  const end = await pointWithin(target);

  await page.mouse.move(end.x, end.y, { steps });
  await page.mouse.up();
}
