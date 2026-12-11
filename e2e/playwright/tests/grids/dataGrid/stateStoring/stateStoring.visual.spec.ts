import type { Properties } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';
import { makeRowsViewTemplatesAsync } from '../../helpers/asyncTemplates';
import { getData } from '../../helpers/generateDataSourceData';

test.describe('State Storing', () => {
  // T1188828
  test('The rows should render correctly when cellTemplates are used and the selectedRowKeys array contains an invalid key', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (data): Properties => ({
      height: 800,
      renderAsync: false,
      // @ts-expect-error private option
      templatesRenderAsynchronously: true,
      dataSource: data,
      columns: [
        {
          dataField: 'field_0',
          cellTemplate: (_, { value }) => ($('<div/>') as any).text(value),
        },
      ],
      stateStoring: {
        enabled: true,
        type: 'custom',
        customLoad: () => Promise.resolve({
          selectedRowKeys: ['key-invalid'],
        }),
      },
      paging: { pageSize: 50 },
      scrolling: {
        rowRenderingMode: 'virtual',
      },
    }), DEFAULT_SELECTOR, { arg: getData(1000, 1) });

    // simulating async rendering in React
    await makeRowsViewTemplatesAsync(page, DEFAULT_SELECTOR);

    // arrange
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    // assert
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await testScreenshot(page, 'T1188828-state-storing-with-selected-row-keys.png', { element: dataGrid.element });
  });
});
