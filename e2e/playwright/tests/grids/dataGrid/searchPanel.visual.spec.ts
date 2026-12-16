import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import DataGrid from '../../../models/dataGrid';

test.describe('Search Panel', () => {
  test.use({ browserSize: [800, 800] });

  // T1046688
  test('searchPanel has correct view inside masterDetail', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => ({
      dataSource: [{ column1: 'first' }],
      columns: ['column1'],
      masterDetail: {
        enabled: true,
        template(container) {
          ($('<div>') as any)
            .dxDataGrid({
              searchPanel: {
                visible: true,
                width: 240,
                placeholder: 'Search...',
              },
              columns: ['detail1'],
              dataSource: [],
            })
            .appendTo(container);
        },
      },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    // act
    await dataGrid.getDataRow(0).getCommandCell(0).element.click();

    const masterRow = dataGrid.getMasterRow(0);
    const masterGrid = masterRow.getDataGrid();

    // assert
    await testScreenshot(page, 'T1046688.searchPanel.png', { element: masterGrid.element });
  });
});
