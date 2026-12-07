import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { dragToElement } from '../../../../helpers/dragUtils';
import { testScreenshot } from '../../../../helpers/screenshots';
import PivotGrid from '../../../../models/pivotGrid';
import { mockOLAPApi, OFFSET_ROWS_REQUEST } from '../apiMocks/OLAP_api.mock';
import { blurActiveElement } from '../testHelpers';

test.describe('pivotGrid_olap_drag-n-drop', () => {
  [true, false].forEach((showRowGrandTotals) => {
    test(`Empty table has one ${showRowGrandTotals ? 'total' : 'empty'} row after drag-n-drop for paginated data`, async ({ page }) => {
      await mockOLAPApi(page);

      await createWidget(page, 'dxPivotGrid', {
        height: 500,
        fieldPanel: { visible: true },
        showRowGrandTotals,
        scrolling: { mode: 'virtual', useNative: false },
        dataSource: {
          paginate: true,
          fields: [
            { dataField: '[Customer].[Customer]', area: 'row' },
            { dataField: '[Ship Date].[Calendar Year]', area: 'column' },
            { dataField: '[Measures].[Internet Sales Amount]', area: 'data' },
          ],
          store: {
            type: 'xmla',
            url: 'https://api/data',
            catalog: 'Catalog',
            cube: 'Cube',
          },
        },
      });

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
      const loadPanel = pivotGrid.getLoadPanel();

      await expect.poll(() => loadPanel.isInvisible()).toBe(true);

      const offsetRowsResponse = page.waitForResponse(
        (response) => OFFSET_ROWS_REQUEST.test(response.request().postData() ?? ''),
      );

      await pivotGrid.scrollTo({ top: 5000 });
      await offsetRowsResponse;

      await expect.poll(() => loadPanel.isInvisible()).toBe(true);

      await dragToElement(
        page,
        pivotGrid.getRowHeaderArea().getField(),
        pivotGrid.getColumnHeaderArea().element,
      );
      await expect.poll(() => loadPanel.isInvisible()).toBe(true);

      await blurActiveElement(page);

      await testScreenshot(
        page,
        `empty_table_after_dnd (showRowGrandTotals=${showRowGrandTotals}).png`,
        { element: pivotGrid.element },
      );
    });
  });
});
