/* eslint-disable no-param-reassign -- customizeColumns changes the columns it gets */
import type { Locator } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';
import { getData } from '../../helpers/generateDataSourceData';

const getRectProperty = (locator: Locator, property: 'left' | 'right'): Promise<number> => locator
  .evaluate((element, name) => element.getBoundingClientRect()[name], property);

test.describe('Resize columns - nextColumn mode', () => {
  test.use({ browserSize: [900, 800] });

  test('The separator should have correct position when resizing fixed column on the right (rtlEnabled = false) (T1335911)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (data) => ({
      dataSource: data,
      columnAutoWidth: true,
      allowColumnResizing: true,
      columnWidth: 200,
      columnResizingMode: 'nextColumn',
      customizeColumns: (columns) => {
        columns[5].fixed = true;
        columns[5].fixedPosition = 'right';
        columns[6].fixed = true;
        columns[6].fixedPosition = 'right';
      },
    }), DEFAULT_SELECTOR, { arg: getData(5, 25) });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const separator = dataGrid.getColumnsSeparator();
    const fixedHeaderCell = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(23).element;

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.resizeHeader(23, -100, false);

    const fixedCellLeft = await getRectProperty(fixedHeaderCell, 'left');

    await expect.poll(async () => Math.abs(await getRectProperty(separator, 'left') - fixedCellLeft))
      .toBeLessThanOrEqual(1);
  });

  test('The separator should have correct position when resizing fixed column on the left (rtlEnabled = true) (T1335911)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (data) => ({
      dataSource: data,
      rtlEnabled: true,
      columnAutoWidth: true,
      allowColumnResizing: true,
      columnWidth: 200,
      columnResizingMode: 'nextColumn',
      customizeColumns: (columns) => {
        columns[5].fixed = true;
        columns[5].fixedPosition = 'left';
        columns[6].fixed = true;
        columns[6].fixedPosition = 'left';
      },
    }), DEFAULT_SELECTOR, { arg: getData(5, 25) });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const separator = dataGrid.getColumnsSeparator();
    const fixedHeaderCell = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(23).element;

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.resizeHeader(23, -100, false, 'right');

    const fixedCellRight = await getRectProperty(fixedHeaderCell, 'right');

    await expect.poll(async () => Math.abs(await getRectProperty(separator, 'left') - fixedCellRight))
      .toBeLessThanOrEqual(1);
  });
});
