import { expect, test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import DataGrid from '../../../../../models/dataGrid';

test.describe('Focused row', () => {
  test('Group should expand when focusedRowKey is set', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const groupValue of [null, undefined, -1, 'test']) {
      await test.step(`groupValue = ${groupValue}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [
            { id: 1, group: groupValue, name: 'Item 1' },
            { id: 2, group: groupValue, name: 'Item 2' },
            { id: 3, group: 'A', name: 'Item 3' },
            { id: 4, group: 'A', name: 'Item 4' },
          ],
          keyExpr: 'id',
          grouping: {
            autoExpandAll: false,
          },
          columns: [
            { dataField: 'id' },
            { dataField: 'group', groupIndex: 0 },
            { dataField: 'name' },
          ],
          height: 400,
          focusedRowEnabled: true,
        });

        await expect.poll(() => dataGrid.isReady()).toBe(true);

        await dataGrid.apiOption('focusedRowKey', 1);

        await testScreenshot(page, `focused-row_under_group=${groupValue}.png`, { element: dataGrid.element });
      });
    }
  });

  test('Group should expand when focusedRowKey is set and data items have \'items\' property', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [
        {
          id: 1, group: 'A', name: 'Item 1', items: 1,
        },
        {
          id: 2, group: 'A', name: 'Item 2', items: 2,
        },
      ],
      keyExpr: 'id',
      grouping: {
        autoExpandAll: false,
      },
      columns: [
        { dataField: 'id' },
        { dataField: 'group', groupIndex: 0 },
        { dataField: 'name' },
        { dataField: 'items' },
      ],
      height: 400,
      focusedRowEnabled: true,
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.apiOption('focusedRowKey', 1);

    await testScreenshot(page, 'focused-row_under_group_when_data-items_have_items-property.png', { element: dataGrid.element });
  });
});
