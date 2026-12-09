import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import PivotGrid from '../../../../models/pivotGrid';

test.describe('PivotGrid_KBN_fieldChooser', () => {
  ([
    ['filter-fields', { visible: true, showFilterFields: true }],
    ['column-fields', { visible: true, showDataFields: true }],
    ['description-cell', { visible: false }],
  ] as const).forEach(([areaName, fieldPanelOptions]) => {
    test(`Field chooser button should have visible focus state when placed in ${areaName}`, async ({ page }) => {
      await createWidget(page, 'dxPivotGrid', {
        allowFiltering: true,
        showBorders: true,
        height: 470,
        fieldChooser: {
          enabled: true,
        },
        fieldPanel: fieldPanelOptions,
      }, DEFAULT_SELECTOR);

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

      await page.keyboard.press('Tab');
      await expect(pivotGrid.getFieldChooserButton()).toBeFocused();

      await testScreenshot(page, `field-chooser-button_focus_${areaName}.png`);
    });
  });

  test('Export button should have visible focus state', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      allowFiltering: true,
      showBorders: true,
      height: 470,
      fieldChooser: {
        enabled: true,
      },
      export: {
        enabled: true,
      },
    }, DEFAULT_SELECTOR);

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(pivotGrid.getExportButton()).toBeFocused();

    await testScreenshot(page, 'export-button_focus.png');
  });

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
