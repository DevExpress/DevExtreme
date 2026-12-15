import type { Page } from '@playwright/test';
import { DEFAULT_THEME, TEST_PAGE_URL } from './const';

// The optional libraries of the test page: tests/container.html adds the ones the URL lists.
export type Library = 'quill' | 'gantt' | 'aiIntegration';

export const getTestPageUrl = (libraries: Library[]): string => (
  libraries.length === 0 ? TEST_PAGE_URL : `${TEST_PAGE_URL}?libraries=${libraries.join(',')}`
);

const FIRST_FRAME_TIMEOUT = 3000;

const drawsFrames = (page: Page): Promise<boolean> => page.evaluate(
  (timeout) => new Promise<boolean>((resolve) => {
    // eslint-disable-next-line no-restricted-syntax -- a deadline for the first frame, not a wait
    setTimeout(() => resolve(false), timeout);
    requestAnimationFrame(() => resolve(true));
  }),
  FIRST_FRAME_TIMEOUT,
);

// Now and then Chrome draws no frame of a freshly loaded page: its scripts run, but every
// screenshot and every actionability check waits for a frame until it times out. The page is
// loaded once more then; a page that still draws nothing fails the test at once.
export async function openTestPage(page: Page, url: string): Promise<void> {
  await page.goto(url);

  if (!await drawsFrames(page)) {
    // eslint-disable-next-line no-console
    console.warn(`${url} drew no frame in ${FIRST_FRAME_TIMEOUT} ms, reloading it`);
    await page.reload();

    if (!await drawsFrames(page)) {
      throw new Error(`${url} draws no frames after a reload`);
    }
  }

  await page.waitForFunction(() => !!(window as any).DevExpress);
}

export async function changeTheme(page: Page, themeName: string): Promise<void> {
  await page.evaluate(async (theme) => {
    const { themes } = (window as any).DevExpress.ui;

    if (themes.current() === theme) {
      return;
    }

    await new Promise<void>((resolve) => {
      themes.ready(resolve);
      themes.current(theme);
    });
  }, themeName);
}

export async function getCurrentTheme(page: Page): Promise<string> {
  const theme = await page.evaluate(() => (window as any).DevExpress?.ui.themes.current());

  return theme ?? DEFAULT_THEME;
}

export async function resetPageState(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement && document.activeElement !== document.body) {
      (document.activeElement as HTMLElement).blur();
    }

    window.getSelection()?.removeAllRanges();
  });

  await page.mouse.move(1, 1);
}
