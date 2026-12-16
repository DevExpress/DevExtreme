import type { ColumnHeaderCellTemplateData } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import DataGrid from '../../../models/dataGrid';
import type { ColumnViewTemplateOptions } from '../helpers/asyncTemplates';

test.describe('Selection', () => {
  // T1141405
  test('The Select All checkbox should be visible when a column headerCellTemplate is specified (React)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [...new Array(2)].map((_, index) => ({ id: index, text: `item ${index}` })),
      renderAsync: false,
      // @ts-expect-error private option
      templatesRenderAsynchronously: true,
      loadingTimeout: 200,
      columns: [
        { dataField: 'id', headerCellTemplate: '#test' },
        { dataField: 'text' },
      ],
      selection: {
        mode: 'multiple',
      },
    });

    // simulating async rendering in React
    await page.evaluate((gridSelector) => {
      const grid = ($(gridSelector) as any).dxDataGrid('instance');

      // eslint-disable-next-line no-underscore-dangle
      grid.getView('columnHeadersView')._templatesCache = {};

      // eslint-disable-next-line no-underscore-dangle
      grid._getTemplate = () => ({
        render(options: ColumnViewTemplateOptions<ColumnHeaderCellTemplateData>) {
          // The template renders after the grid, like an asynchronous template of a framework.
          // eslint-disable-next-line no-restricted-syntax
          setTimeout(() => {
            $(options.container).html('<div>Custom  header template</div>');
            options.deferred?.resolve();
          }, 100);
        },
      });
    }, DEFAULT_SELECTOR);

    // arrange, act
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);
    await expect(dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(1).element).toContainText('header template');

    // assert
    await testScreenshot(page, 'T1141405-grid-select-all.png', { element: dataGrid.element });
  });
});
