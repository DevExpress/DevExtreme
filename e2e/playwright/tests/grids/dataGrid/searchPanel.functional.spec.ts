import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import DataGrid from '../../../models/dataGrid';

test.describe('Search Panel', () => {
  test.use({ browserSize: [800, 800] });

  // T1272535
  test('Base sensitivity search should accept rows with accent letters in lookup columns', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: {
        store: [
          { id: 1, text: 'tešt', lookup: 1 },
          { id: 2, text: 'test', lookup: 2 },
          { id: 3, text: 'chest', lookup: 3 },
        ],
        langParams: {
          locale: 'en-US',
          collatorOptions: {
            sensitivity: 'base',
          },
        },
      },
      keyExpr: 'id',
      searchPanel: { visible: true },
      columns: ['id', 'text', {
        dataField: 'lookup',
        lookup: {
          dataSource: [
            { id: 1, text: 'another' },
            { id: 2, text: 'ánother' },
            { id: 3, text: 'other' },
          ],
          valueExpr: 'id',
          displayExpr: 'text',
        },
      }],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getSearchBox().input.click();
    await page.keyboard.press('a');

    await expect(dataGrid.getDataRows()).toHaveCount(2);
    await expect(dataGrid.getDataRows().filter({ hasText: 'another' }).first()).toBeAttached();
    await expect(dataGrid.getDataRows().filter({ hasText: 'ánother' }).first()).toBeAttached();
  });
});
