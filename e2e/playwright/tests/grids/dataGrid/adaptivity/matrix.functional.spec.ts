import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';
import type { RowBorderExpectation } from '../../helpers/domUtils';
import {
  checkDataCellBorders, checkFilterCellBorders, checkHeaderCellBorders, checkSummaryCellBorders,
} from '../../helpers/domUtils';

const configs = [{
  showColumnLines: true,
  rtlEnabled: false,
}, {
  showColumnLines: false,
  rtlEnabled: false,
}, {
  showColumnLines: true,
  rtlEnabled: true,
}, {
  showColumnLines: false,
  rtlEnabled: true,
}];

test.describe('Adaptivity.Matrix.Functional', () => {
  // Check vertical borders of data cells
  test('Headers and Filter cells should have correct borders when there is the first hidden header', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { showColumnLines, rtlEnabled } of configs) {
      await test.step(`showColumnLines: ${showColumnLines}, rtl: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [
            {
              Col1: 'Data A', Col2: 'Desc A', Col3: 'Group 1', Col4: 'X', Col5: 100, Col6: 50,
            },
            {
              Col1: 'Data B', Col2: 'Desc B', Col3: 'Group 1', Col4: 'Y', Col5: 200, Col6: 20,
            },
            {
              Col1: 'Data C', Col2: 'Desc C', Col3: 'Group 2', Col4: 'Z', Col5: 300, Col6: 10,
            },
          ],
          columns: [
            { dataField: 'Col1', hidingPriority: 0 },
            { dataField: 'Col2' },
            { dataField: 'Col3' },
          ],
          width: 250,
          filterRow: { visible: true },
          showColumnLines,
          rtlEnabled,
          columnWidth: 100,
        });

        const getExpectedBorders = (): RowBorderExpectation[] => {
          if (showColumnLines) {
            return [
              {
                rowIndex: 0,
                cells: [
                  { columnIndex: 0, name: 'Col 1', expected: [0, 0] },
                  { columnIndex: 1, name: 'Col 2', expected: rtlEnabled ? [1, 0] : [0, 1] },
                  { columnIndex: 2, name: 'Col 3', expected: [1, 1] },
                ],
              },
            ];
          }

          return [
            {
              rowIndex: 0,
              cells: [
                { columnIndex: 0, name: 'Col 1', expected: [0, 0] },
                { columnIndex: 1, name: 'Col 2', expected: [0, 0] },
                { columnIndex: 2, name: 'Col 3', expected: [0, 0] },
              ],
            },
          ];
        };
        const expectedBorders = getExpectedBorders();

        await expect.poll(() => dataGrid.isReady()).toBe(true);
        await checkHeaderCellBorders(dataGrid, expectedBorders);
        await checkFilterCellBorders(dataGrid, expectedBorders);
      });
    }
  });

  test('Data cells should have correct borders when there is the first hidden header', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { showColumnLines, rtlEnabled } of configs) {
      await test.step(`showColumnLines: ${showColumnLines}, rtl: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [
            {
              Col1: 'Data A', Col2: 'Desc A', Col3: 'Group 1', Col4: 'X', Col5: 100, Col6: 50,
            },
            {
              Col1: 'Data B', Col2: 'Desc B', Col3: 'Group 1', Col4: 'Y', Col5: 200, Col6: 20,
            },
            {
              Col1: 'Data C', Col2: 'Desc C', Col3: 'Group 2', Col4: 'Z', Col5: 300, Col6: 10,
            },
          ],
          columns: [
            { dataField: 'Col1', hidingPriority: 0 },
            { dataField: 'Col2' },
            { dataField: 'Col3' },
          ],
          width: 250,
          showColumnLines,
          rtlEnabled,
          columnWidth: 100,
        });

        const getExpectedBorders = (): RowBorderExpectation[] => {
          if (showColumnLines) {
            return [
              {
                rowIndex: 0,
                cells: [
                  { columnIndex: 0, name: 'Col 1', expected: [0, 0] },
                  { columnIndex: 1, name: 'Col 2', expected: rtlEnabled ? [1, 0] : [0, 1] },
                  // The last visible data column has the dx-last-data-cell class.
                  // This class removes the border on the right. For some reason,
                  // the headers don't have this class. But everything looks fine visually.
                  { columnIndex: 2, name: 'Col 3', expected: [1, 0] },
                ],
              },
            ];
          }

          return [
            {
              rowIndex: 0,
              cells: [
                { columnIndex: 0, name: 'Col 1', expected: [0, 0] },
                { columnIndex: 1, name: 'Col 2', expected: [0, 0] },
                { columnIndex: 2, name: 'Col 3', expected: [0, 0] },
              ],
            },
          ];
        };
        const expectedBorders = getExpectedBorders();

        await expect.poll(() => dataGrid.isReady()).toBe(true);
        await checkDataCellBorders(dataGrid, expectedBorders);
      });
    }
  });

  test('Summary cells should have correct borders when there is the first hidden header', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { showColumnLines, rtlEnabled } of configs) {
      await test.step(`showColumnLines: ${showColumnLines}, rtl: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [
            {
              Col1: 'Data A', Col2: 'Desc A', Col3: 'Group 1', Col4: 'X', Col5: 100, Col6: 50,
            },
            {
              Col1: 'Data B', Col2: 'Desc B', Col3: 'Group 1', Col4: 'Y', Col5: 200, Col6: 20,
            },
            {
              Col1: 'Data C', Col2: 'Desc C', Col3: 'Group 2', Col4: 'Z', Col5: 300, Col6: 10,
            },
          ],
          columns: [
            { dataField: 'Col1', hidingPriority: 0 },
            { dataField: 'Col2' },
            { dataField: 'Col3' },
          ],
          width: 250,
          summary: {
            totalItems: [{
              column: 'Col2',
              summaryType: 'count',
            }],
          },
          showColumnLines,
          rtlEnabled,
          columnWidth: 100,
        });

        const expectedSummaryCellBorders: RowBorderExpectation[] = [{
          rowIndex: 0,
          cells: [
            { columnIndex: 0, name: 'Col 1', expected: [0, 0] },
            { columnIndex: 1, name: 'Col 2', expected: [0, 0] },
            { columnIndex: 2, name: 'Col 3', expected: [0, 0] },
          ],
        }];

        await expect.poll(() => dataGrid.isReady()).toBe(true);
        await checkSummaryCellBorders(dataGrid, expectedSummaryCellBorders);
      });
    }
  });
});
