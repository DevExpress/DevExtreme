import { expect, test } from '@playwright/test';
import { describeManualTest, testScreenshot } from '../../../utils/visual-tests/playwright/manual-test';

describeManualTest('DataGrid', 'VirtualScrolling', { width: 900, height: 600 }, () => {
  test('VirtualScrolling', async ({ page }) => {
    const thumb = page.locator('.dx-scrollbar-vertical .dx-scrollable-scroll').first();
    const firstRow = page.locator('.dx-data-row').first();

    await thumb.hover();
    await testScreenshot(page, 'datagrid_virtual_scrolling_2_desktop.png');

    const firstRowText = await firstRow.innerText();
    const thumbBox = await thumb.boundingBox();

    await page.locator('.dx-scrollable-container').first()
      .evaluate((element, [x, y]) => element.scrollBy(x, y), [0, 2000000]);

    // The grid draws the rows of the new position and moves the thumb in two steps, each on a timer of its own.
    await expect(firstRow).not.toHaveText(firstRowText);
    await expect.poll(async () => (await thumb.boundingBox())?.y).not.toBe(thumbBox?.y);

    await testScreenshot(page, 'datagrid_virtual_scrolling_3_desktop.png');
  });
});
