import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import HeaderFilter from '../../../models/dataGrid/headers/headerFilter';
import PivotGrid from '../../../models/pivotGrid';

test.describe('pivotGrid_headerFilter', () => {
  test('[T1284200] Should handle dxList "selectAll" when has unselected items on the second page', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      dataSource: {
        fields: [
          {
            dataField: 'id',
            area: 'column',
            filterType: 'exclude',
            filterValues: [70],
          },
        ],
        store: new Array(100).fill(null).map((_, idx) => ({
          id: idx,
        })),
      },
      allowSorting: true,
      allowFiltering: true,
      fieldPanel: {
        visible: true,
      },
    });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const filterIconElement = pivotGrid.getColumnHeaderArea().getHeaderFilterIcon().element;
    const headerFilter = new HeaderFilter(page);
    const list = headerFilter.getList();

    await filterIconElement.click();
    await list.selectAll.checkBox.element.click();

    await list.selectAll.checkBox.expectChecked();

    await list.selectAll.checkBox.element.click();

    await list.selectAll.checkBox.expectChecked(false);
  });
});
