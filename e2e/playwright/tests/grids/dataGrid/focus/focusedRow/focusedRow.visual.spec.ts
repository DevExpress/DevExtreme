import { expect, test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import { changeTheme } from '../../../../../helpers/testPageUtils';
import DataGrid from '../../../../../models/dataGrid';

test.describe('Focused row', () => {
  test('Focused row should be shown after reloading the page (T1058983)', async ({ page, theme }) => {
    const createDataGrid = (): Promise<void> => createWidget(page, 'dxDataGrid', () => ({
      dataSource: new Array(100).fill(null).map((_, index) => ({
        ID: index + 1,
        Name: `Name ${index + 1}`,
      })),
      keyExpr: 'ID',
      height: 500,
      stateStoring: {
        enabled: true,
        type: 'custom',
        customSave: (state) => {
          localStorage.setItem('mystate', JSON.stringify(state));
        },
        customLoad: () => {
          const state = localStorage.getItem('mystate');

          return state ? JSON.parse(state) : state;
        },
      },
      scrolling: {
        mode: 'virtual',
      },
      focusedRowEnabled: true,
      focusedRowKey: 90,
    }));

    await createDataGrid();

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await expect.poll(() => dataGrid.isFocusedRowInViewport()).toBe(true);

    await dataGrid.scrollTo({ top: 0 });

    // The simulated scrollable (Linux) reports -0 at the top, which toBe(0) rejects.
    await expect.poll(() => dataGrid.getScrollTop()).toBeCloseTo(0);

    await page.reload();
    await page.waitForFunction(() => !!(window as any).DevExpress);
    // A reload drops the theme the fixture applied.
    await changeTheme(page, theme);
    await createDataGrid();
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await expect.poll(() => dataGrid.isFocusedRowInViewport()).toBe(true);
  });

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
