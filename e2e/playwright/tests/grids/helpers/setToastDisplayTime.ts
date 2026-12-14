import type { Page } from '@playwright/test';

export const setToastDisplayTime = (
  page: Page,
  displayTime: number,
): Promise<void> => page.evaluate(
  (time) => {
    (window as any).DevExpress.ui.dxToast.defaultOptions({
      options: {
        displayTime: time,
      },
    });
  },
  displayTime,
);
