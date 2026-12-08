import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import PivotGrid from '../../../../models/pivotGrid';
import { sales } from '../data';

test.describe('pivotGrid_kbn_expandIcon', () => {
  test('Expandable cell should have a visible focus outline when focused by keyboard', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      width: 600,
      allowExpandAll: true,
      fieldChooser: {
        enabled: false,
      },
      dataSource: {
        fields: [{
          dataField: 'region',
          area: 'row',
          expanded: false,
        }, {
          dataField: 'city',
          area: 'row',
        }, {
          dataField: 'date',
          area: 'column',
        }, {
          dataField: 'amount',
          area: 'data',
          summaryType: 'sum',
          dataType: 'number',
        }],
        store: sales,
      },
    });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const focusedExpandableCell = page.locator(':focus [aria-expanded]');

    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press('Tab');

      if (await focusedExpandableCell.count() > 0) {
        break;
      }
    }

    await expect(focusedExpandableCell, 'an expandable cell is focused').toBeAttached();

    await testScreenshot(page, 'pivotgrid_kbn_expandable_cell_focused.png', { element: pivotGrid.element });
  });
});
