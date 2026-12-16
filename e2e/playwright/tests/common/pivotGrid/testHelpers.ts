import type { Page } from '@playwright/test';

export const blurActiveElement = (page: Page): Promise<void> => page.evaluate(() => {
  const activeElement = document.activeElement as HTMLElement | null;
  activeElement?.blur();
});
