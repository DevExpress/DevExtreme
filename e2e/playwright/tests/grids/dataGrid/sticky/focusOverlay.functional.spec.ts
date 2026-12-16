/* eslint-disable no-param-reassign -- customizeColumns changes the columns it gets */
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { hasHorizontalScroll } from '../../../../helpers/domUtils';
import { dragToOffset } from '../../../../helpers/dragUtils';
import DataGrid from '../../../../models/dataGrid';
import { getData } from '../../helpers/generateDataSourceData';

test.describe('FixedColumns - Focus Overlay', () => {
  test('Native scrollbar should not be shown when the focus overlay is visible (T1310336)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (data) => ({
      dataSource: data,
      keyExpr: 'field_0',
      height: 300,
      focusedRowEnabled: true,
      customizeColumns(columns) {
        columns[0].fixed = true;
        columns[1].groupIndex = 0;
      },
      scrolling: {
        useNative: true,
      },
      editing: {
        mode: 'cell',
        allowUpdating: true,
      },
    }), DEFAULT_SELECTOR, { arg: getData(20, 5) });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const scrollableContainer = dataGrid.getScrollContainer();
    const firstGroupRow = dataGrid.getGroupRow(0);
    const firstDataRow = dataGrid.getDataRow(1);
    const secondDataCell = firstDataRow.getDataCell(2);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dragToOffset(page, secondDataCell.element, -2, 0, { offsetX: 1 });

    await firstDataRow.expectFocusedRow();
    await expect(dataGrid.getFocusOverlay()).not.toBeVisible();
    await expect.poll(() => hasHorizontalScroll(scrollableContainer)).toBe(false);

    await page.keyboard.press('ArrowUp');

    await firstGroupRow.expectFocusedRow();
    await expect(dataGrid.getFocusOverlay()).toBeVisible();
    await expect.poll(() => hasHorizontalScroll(scrollableContainer)).toBe(false);
  });
});
