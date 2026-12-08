import { test } from '@playwright/test';
import { describeManualTest, testScreenshot } from '../../../utils/visual-tests/playwright/manual-test';

describeManualTest('VectorMap', 'TooltipsCustomization', { width: 900, height: 700 }, () => {
  test('Tooltip', async ({ page }) => {
    const label = page.locator('#vector-map tspan').filter({ hasText: /^Canada$/ }).first();

    // Transparent trackers cover the SVG and take the mouse, so the actionability check is skipped.
    await label.hover({ force: true });
    await testScreenshot(page, 'vectormap_tooltip.png');
  });
});
