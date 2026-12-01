import { test } from '@playwright/test';
import { describeManualTest, testScreenshot } from '../../../utils/visual-tests/playwright/manual-test';

describeManualTest('Charts', 'Crosshair', { width: 900, height: 600 }, () => {
  test('Chart.Crosshair', async ({ page }) => {
    const point = page.locator('.dxc-series').nth(1).locator('circle').nth(1);

    // Transparent trackers cover the SVG and take the mouse, so the actionability check is skipped.
    await point.hover({ force: true });
    await testScreenshot(page, 'charts_crosshair.png');
  });
});
