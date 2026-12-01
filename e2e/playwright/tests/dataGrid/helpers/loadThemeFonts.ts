import type { Page } from '@playwright/test';

// A theme's web fonts load on first use. A grid with columnAutoWidth measures its text as it
// renders, so its widths come from the web font (the material "roboto fallback") only when it has
// already arrived, and from the next font in the stack otherwise. Loading the fonts first gives
// every run the same layout.
export const loadThemeFonts = (page: Page): Promise<void> => page.evaluate(async () => {
  const loading: Promise<FontFace>[] = [];

  document.fonts.forEach((font) => {
    loading.push(font.load());
  });

  await Promise.allSettled(loading);
});
