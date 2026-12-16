import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { getThemePostfix } from './themeUtils';
import { changeTheme, getCurrentTheme } from './testPageUtils';

export interface ScreenshotOptions {
  element?: Locator | string | null;
  // Shoots the scroll size of the element instead of its box: what overflows the element, such as a
  // popup rendered into it, stays in the picture.
  withOverflow?: boolean;
  theme?: string;
  shouldTestInCompact?: boolean;
  compactCallBack?: () => Promise<unknown>;
  themeChanged?: () => Promise<unknown>;
}

const getScreenshotName = (baseName: string, theme: string): string => {
  const themePostfix = getThemePostfix(theme);

  return baseName.endsWith('.png')
    ? baseName.replace('.png', `${themePostfix}.png`)
    : `${baseName}${themePostfix}.png`;
};

const resolveLocator = (
  page: Page,
  element: Locator | string | null | undefined,
): Locator | null => {
  if (typeof element === 'string') {
    return page.locator(element);
  }

  return element ?? null;
};

const viewportClip = async (page: Page): Promise<{
  x: number; y: number; width: number; height: number;
}> => page.evaluate(() => ({
  x: 0,
  y: 0,
  width: document.documentElement.clientWidth,
  height: document.documentElement.clientHeight,
}));

// The Playwright element screenshot stitches an element that outgrows the viewport into one picture
// no user sees. Such an element is shot as the part of it on screen once its start is scrolled into
// view. An element that fits takes the usual element shot unless the shot is "withOverflow".
const clippedToViewport = async (
  page: Page,
  locator: Locator,
  withOverflow: boolean,
): Promise<{ x: number; y: number; width: number; height: number } | null> => {
  const box = await locator.boundingBox();

  if (!box) {
    return null;
  }

  const viewport = await viewportClip(page);
  const scrollSize = withOverflow
    ? await locator.evaluate((element) => ({
      width: element.clientLeft + element.scrollWidth,
      height: element.clientTop + element.scrollHeight,
    }))
    : { width: 0, height: 0 };
  const fitsViewport = Math.max(box.width, scrollSize.width) <= viewport.width
    && Math.max(box.height, scrollSize.height) <= viewport.height;

  if (fitsViewport && !withOverflow) {
    return null;
  }

  if (!fitsViewport) {
    // The clip has to stay inside the viewport: a full-page capture widens the viewport to the
    // whole document, the scrollbar goes away, and a widget that fills its container re-lays out
    // to the wider space — the shot would show a layout the page never had.
    await locator.evaluate((element) => {
      element.scrollIntoView({ block: 'start', inline: 'start' });
    });
  }

  const scrolled = await locator.boundingBox() ?? box;
  const x = Math.max(scrolled.x, 0);
  const y = Math.max(scrolled.y, 0);

  return {
    x,
    y,
    width: Math.min(Math.max(scrolled.width, scrollSize.width), viewport.width - x),
    height: Math.min(Math.max(scrolled.height, scrollSize.height), viewport.height - y),
  };
};

// Soft: a mismatch does not stop the test, so one run reports every changed shot, and the test
// still fails at its end.
const expectScreenshot = async (
  page: Page,
  locator: Locator | null,
  name: string,
  withOverflow: boolean,
): Promise<void> => {
  if (!locator) {
    await expect.soft(page).toHaveScreenshot([name]);
    return;
  }

  const clip = await clippedToViewport(page, locator, withOverflow);

  if (clip) {
    await expect.soft(page).toHaveScreenshot([name], { clip });
    return;
  }

  await expect.soft(locator).toHaveScreenshot([name]);
};

export async function testScreenshot(
  page: Page,
  screenshotName: string,
  options?: ScreenshotOptions,
): Promise<void> {
  const {
    element,
    withOverflow = false,
    theme,
    shouldTestInCompact = false,
    compactCallBack,
    themeChanged,
  } = options ?? {};

  const activeTheme = await getCurrentTheme(page);

  if (theme) {
    await changeTheme(page, theme);
    await themeChanged?.();
  }

  const target = resolveLocator(page, element);

  await expectScreenshot(
    page,
    target,
    getScreenshotName(screenshotName, theme ?? activeTheme),
    withOverflow,
  );

  if (shouldTestInCompact) {
    // The theme of a "- compact" job already ends with the suffix; appending it twice would ask
    // for a theme that does not exist.
    const compactTheme = `${(theme ?? activeTheme).replace(/\.compact$/, '')}.compact`;

    await changeTheme(page, compactTheme);
    await compactCallBack?.();

    await expectScreenshot(
      page,
      target,
      getScreenshotName(screenshotName, compactTheme),
      withOverflow,
    );
  }

  if (theme || shouldTestInCompact) {
    await changeTheme(page, activeTheme);
  }
}
