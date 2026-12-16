import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import PivotGrid from '../../../../models/pivotGrid';

test.describe('PivotGrid_KBN_fieldChooser', () => {
  test('Field chooser button should have correct aria attributes', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      allowFiltering: true,
      showBorders: true,
      height: 470,
      fieldChooser: {
        enabled: true,
      },
    }, DEFAULT_SELECTOR);

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

    await expect(pivotGrid.getFieldChooserButton()).toHaveAttribute('aria-haspopup', 'dialog');

    await expect(pivotGrid.getFieldChooserButton()).toHaveAttribute('aria-label', 'Show Field Chooser');
  });

  test('Field chooser button should be focused after field chooser popup is closed', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      allowFiltering: true,
      showBorders: true,
      height: 470,
      fieldChooser: {
        enabled: true,
      },
    }, DEFAULT_SELECTOR);

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect.poll(() => pivotGrid.getFieldChooserPopup().isVisible()).toBe(true);

    await page.keyboard.press('Escape');
    await expect.poll(() => pivotGrid.getFieldChooserPopup().isVisible()).toBe(false);
    await expect(pivotGrid.getFieldChooserButton()).toBeFocused();
  });
});
