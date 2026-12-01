/* eslint-disable no-param-reassign -- customizeColumns changes the columns it gets */
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import TreeList from '../../../../models/treeList';
import { loadThemeFonts } from '../../../dataGrid/helpers/loadThemeFonts';

const getItems = (): Record<string, unknown>[] => new Array(20).fill(null).map((_, index) => {
  const item: Record<string, unknown> = {
    id: index + 1,
    parentId: index % 5,
  };

  for (let i = 0; i < 13; i += 1) {
    item[`field${i}`] = `test ${i} ${index + 2}`;
  }

  return item;
});

test.describe('Sticky columns - Drag and Drop', () => {
  test.describe(() => {
    test.use({ browserSize: [900, 800] });

    test('Header hover should display correctly when there are fixed columns', {
      tag: ['@material.blue.light', '@generic.light'],
    }, async ({ page }) => {
      await loadThemeFonts(page);
      await createWidget(page, 'dxTreeList', (items) => ({
        dataSource: items,
        keyExpr: 'id',
        columnFixing: {
          enabled: true,
        },
        width: 850,
        autoExpandAll: true,
        columnAutoWidth: true,
        customizeColumns(columns) {
          columns[5].fixed = true;
          columns[6].fixed = true;

          columns[8].fixed = true;
          columns[8].fixedPosition = 'right';
          columns[9].fixed = true;
          columns[9].fixedPosition = 'right';
        },
      }), DEFAULT_SELECTOR, { arg: getItems() });

      const treeList = new TreeList(page, DEFAULT_SELECTOR);
      const headerCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(13);

      await expect.poll(() => treeList.isReady()).toBe(true);

      await headerCell.element.hover();

      await headerCell.expectHovered();

      await testScreenshot(page, 'treelist_header_hover_with_fixed_columns.png', { element: treeList.element });
    });
  });

  test('Row hover should display correctly when there are fixed columns', { tag: ['@generic.light'] }, async ({ page }) => {
    await loadThemeFonts(page);
    await createWidget(page, 'dxTreeList', (items) => ({
      dataSource: items,
      keyExpr: 'id',
      columnFixing: {
        enabled: true,
      },
      width: 850,
      autoExpandAll: true,
      columnAutoWidth: true,
      hoverStateEnabled: true,
      customizeColumns(columns) {
        columns[5].fixed = true;
        columns[6].fixed = true;

        columns[8].fixed = true;
        columns[8].fixedPosition = 'right';
        columns[9].fixed = true;
        columns[9].fixedPosition = 'right';
      },
    }), DEFAULT_SELECTOR, { arg: getItems() });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const dataRow = treeList.getDataRow(1);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await dataRow.element.hover();

    await dataRow.expectHovered();

    await testScreenshot(page, 'treelist_row_hover_with_fixed_columns.png', { element: treeList.element });
  });
});
