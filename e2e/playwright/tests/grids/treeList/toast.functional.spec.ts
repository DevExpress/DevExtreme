import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TreeList from '../../../models/treeList';

const setToastDisplayTime = (page: Page, displayTime: number): Promise<void> => page.evaluate(
  (time) => {
    (window as any).DevExpress.ui.dxToast.defaultOptions({
      options: {
        displayTime: time,
      },
    });
  },
  displayTime,
);

test.describe('Toasts in TreeList', () => {
  test('Toast should hide after the display time', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {});

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await expect.poll(() => treeList.isReady()).toBe(true);

    await setToastDisplayTime(page, 1000);
    await treeList.apiShowErrorToast();
    await expect(treeList.getToast()).toBeAttached();

    // The toast hides when its display time is over.
    await expect(treeList.getToast()).not.toBeAttached();
  });
});
