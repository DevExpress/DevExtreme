import type { LoadOptions } from 'devextreme/artifacts/npm/devextreme/common/data';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';

test.describe('Sorting', () => {
  test('Filter expression should be valid when sortingMethod, remoteOperations, and autoNavigateToFocusedRow are specified (T1200546)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => {
      const sampleData = Array.from({ length: 20 }, (_, i) => ({ ID: i + 1, Name: `Name ${i + 1}` }));
      const sampleAPI = new (window as any).DevExpress.data.ArrayStore(sampleData);
      const store = new (window as any).DevExpress.data.CustomStore({
        key: 'ID',
        load(o: LoadOptions) {
          if (o.filter && typeof o.filter[0] === 'function') {
            return Promise.reject();
          }
          return Promise.all([sampleAPI.load(o), sampleAPI.totalCount(o)]).then((res) => ({
            data: res[0],
            totalCount: res[1],
          }));
        },
      });
      return {
        dataSource: store,
        remoteOperations: true,
        columns: ['ID', {
          dataField: 'Name',
          sortOrder: 'asc',
          sortingMethod() {
            return 1;
          },
        }],
        paging: { pageSize: 5 },
        scrolling: { mode: 'virtual' },
        height: 200,
        showBorders: true,
        focusedRowEnabled: true,
        focusedRowKey: 18,
        autoNavigateToFocusedRow: true,
      };
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    // assert
    await expect(dataGrid.getDataRows()).toHaveCount(6);
    await expect(dataGrid.getErrorRow()).not.toBeAttached();
  });
});
