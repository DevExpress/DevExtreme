import type { ColumnChooserMode } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import DataGrid from '../../../models/dataGrid';
import { getData } from '../helpers/generateDataSourceData';

test.describe('Column chooser', () => {
  test('Column chooser screenshot', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const mode of ['dragAndDrop', 'select'] as ColumnChooserMode[]) {
      await test.step(`mode = ${mode}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: getData(20, 3),
          height: 400,
          showBorders: true,
          columns: [{
            dataField: 'field_0',
            dataType: 'string',
          }, {
            dataField: 'field_1',
            dataType: 'string',
          }, {
            dataField: 'field_2',
            dataType: 'string',
            visible: false,
          }],
          columnChooser: {
            enabled: true,
            mode,
          },
        });

        await dataGrid.apiShowColumnChooser();

        await dataGrid.getColumnChooser().expectOpened();

        await testScreenshot(page, `column-chooser-${mode}-mode.png`, { element: dataGrid.element });
      });
    }
  });

  test('Empty column chooser', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: getData(10, 5),
      keyExpr: 'field_0',
      columnChooser: {
        enabled: true,
      },
      columns: [
        'field_0',
        'field_1',
        'field_2',
        'field_3',
        'field_4',
      ],
    }, DEFAULT_SELECTOR);

    // arrange
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const columnChooser = dataGrid.getColumnChooser();
    const columnChooserButton = dataGrid.getColumnChooserButton();

    // assert
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    // act
    await columnChooserButton.click();

    // assert
    await columnChooser.expectOpened();

    await testScreenshot(page, 'empty-column-chooser.png');
  });

  test('Column chooser checkboxes should be aligned correctly with plain structure', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [],
      columns: ['field1', 'field2', 'field3'],
      width: 700,
      columnChooser: {
        enabled: true,
        mode: 'select',
        search: {
          enabled: true,
        },
        selection: {
          allowSelectAll: true,
        },
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getHeaderPanel().getColumnChooserButton().click();

    const columnChooser = dataGrid.getColumnChooser();

    await testScreenshot(page, 'column-chooser-checkbox-alignment-plain-structure.png', { element: columnChooser.content });
  });

  test('Column chooser checkboxes should be aligned correctly with tree structure', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [],
      columns: [
        'field1',
        {
          caption: 'band1',
          columns: ['field2', 'field3'],
        },
      ],
      width: 700,
      columnChooser: {
        enabled: true,
        mode: 'select',
        search: {
          enabled: true,
        },
        selection: {
          allowSelectAll: true,
        },
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getHeaderPanel().getColumnChooserButton().click();

    const columnChooser = dataGrid.getColumnChooser();

    await testScreenshot(page, 'column-chooser-checkbox-alignment-tree-structure.png', { element: columnChooser.content });
  });

  // T1219785
  test('Check the behavior of pressing the Esc button when dragging a column from the column chooser', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: getData(20, 3),
      height: 400,
      showBorders: true,
      columns: [{
        dataField: 'field_0',
        dataType: 'string',
      }, {
        dataField: 'field_1',
        dataType: 'string',
      }, {
        dataField: 'field_2',
        dataType: 'string',
        visible: false,
      }],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
      },
    });

    // arrange
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getColumnChooserButton().click();

    await testScreenshot(page, 'T1219785-column-chooser-1.png', { element: dataGrid.element });

    await dataGrid.getColumnChooser().focusList();
    await dataGrid.moveColumnChooserColumn(0, -25, -25, true);
    await dataGrid.moveColumnChooserColumn(0, -50, -50);

    await testScreenshot(page, 'T1219785-column-chooser-2.png', { element: dataGrid.element });

    // act
    await page.keyboard.press('Escape');
    await dataGrid.moveColumnChooserColumn(0, -75, -75);

    await testScreenshot(page, 'T1219785-column-chooser-3.png', { element: dataGrid.element });
  });
});
