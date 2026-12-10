import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import DataGrid from '../../../models/dataGrid';

test.describe('Summary', () => {
  test('Group footer navigation should work without keyboard trap', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [
        { id: 1, value1: 1, value2: 1 },
        { id: 2, value1: 1, value2: 1 },
        { id: 3, value1: 1, value2: 1 },
        { id: 4, value1: 1, value2: 1 },
      ],
      columns: [
        'id',
        {
          dataField: 'value1',
          groupIndex: 0,
        },
        'value2',
      ],
      summary: {
        groupItems: [
          {
            column: 'id',
            summaryType: 'count',
            showInGroupFooter: true,
          },
        ],
        totalItems: [
          {
            column: 'id',
            summaryType: 'count',
          },
        ],
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getDataRow(4).getDataCell(1).element.click();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');

    await expect(dataGrid.getFooterRow()).toBeFocused();
  });
});
