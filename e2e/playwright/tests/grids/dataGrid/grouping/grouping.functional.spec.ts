import type { Properties } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';

const customersT1232129 = [
  {
    id: 1,
    number: 2,
    description: 'Material Description',
    groupId: '',
    articleGroup: 'Material',
  },
];

test.describe('Grouping Panel', () => {
  test('DataGrid loses grouping after the expandAll method if a grouped column has calculateDisplayValue (T1232129)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: customersT1232129,
      keyExpr: 'id',
      showBorders: true,
      grouping: {
        autoExpandAll: false,
      },
      columns: [
        'number',
        'description',
        {
          dataField: 'groupId',
          calculateDisplayValue: 'articleGroup',
          groupIndex: 0,
        },
      ],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.apiExpandAll();
    await expect.poll(() => dataGrid.apiColumnOption('groupId', 'groupIndex')).toBe(0);
  });

  test('DataGrid should not lose grouping after the expandAll method if a grouped column has string calculateGroupValue (T1321187)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [{
        id: 0, a: 0, aLabel: 'A_0', b: 'B_0', c: 'C_0',
      }],
      keyExpr: 'id',
      grouping: { autoExpandAll: false },
      columns: [{
        dataField: 'a',
        groupIndex: 0,
        calculateGroupValue: 'aLabel',
      },
      'b', 'c'],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.apiExpandAll();
    await expect.poll(() => dataGrid.apiColumnOption('a', 'groupIndex')).toBe(0);
  });

  test('DataGrid should not change group column after the expandAll method, string calculateGroupValue corresponds another column (T1308536)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [{
        id: 0, a: 0, aLabel: 'A_0', b: 'B_0', c: 'C_0',
      }],
      keyExpr: 'id',
      grouping: { autoExpandAll: false },
      columns: [{
        dataField: 'a',
        groupIndex: 0,
        calculateGroupValue: 'aLabel',
      },
      { dataField: 'aLabel', visible: false },

      'b', 'c'],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const firstGroupCellText = await dataGrid.getGroupRow(0).getCell(1).element.textContent() ?? '';

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.apiExpandAll();
    await expect.poll(() => dataGrid.apiColumnOption('a', 'groupIndex')).toBe(0);
    await expect.poll(() => dataGrid.apiColumnOption('aLabel', 'groupIndex')).toBe(undefined);
    await expect(dataGrid.getGroupRow(0).getCell(1).element).toHaveText(firstGroupCellText);
  });

  test('DataGrid should not change group column after the expandAll method, string calculateGroupValue corresponds another unbound column (T1308536)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (): Properties => ({
      dataSource: [{
        id: 0, a: 0, aLabel: 'A_0', b: 'B_0', c: 'C_0',
      }],
      keyExpr: 'id',
      grouping: { autoExpandAll: false },
      columns: [{
        dataField: 'a',
        groupIndex: 0,
        calculateGroupValue: 'aLabel',
      },
      {
        name: 'aLabel',
        caption: 'aLabel',
        calculateCellValue(data) { return data.aLabel; },
      },
      'b', 'c'],
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const firstGroupCellText = await dataGrid.getGroupRow(0).getCell(1).element.textContent() ?? '';

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.apiExpandAll();
    await expect.poll(() => dataGrid.apiColumnOption('a', 'groupIndex')).toBe(0);
    await expect.poll(() => dataGrid.apiColumnOption('aLabel', 'groupIndex')).toBe(undefined);
    await expect(dataGrid.getGroupRow(0).getCell(1).element).toHaveText(firstGroupCellText);
  });
});
