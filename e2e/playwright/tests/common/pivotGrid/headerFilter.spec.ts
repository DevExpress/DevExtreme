import { expect, onlyTheme, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import HeaderFilter from '../../../models/dataGrid/headers/headerFilter';
import PivotGrid from '../../../models/pivotGrid';
import { sales } from './data';

test.describe('pivotGrid_headerFilter', () => {
  test('Header filter popup', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      allowSorting: true,
      allowFiltering: true,
      fieldPanel: {
        showColumnFields: true,
        showDataFields: true,
        showFilterFields: true,
        showRowFields: true,
        allowFieldDragging: true,
        visible: true,
      },
      headerFilter: {
        search: {
          enabled: true,
        },
      },
      dataSource: {
        fields: [{
          dataField: 'region',
          area: 'column',
        }, {
          dataField: 'date',
          area: 'row',
        }, {
          dataField: 'amount',
          area: 'data',
        }],
        store: sales,
      },
    });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const columnHeaderArea = pivotGrid.getColumnHeaderArea();

    await columnHeaderArea.getHeaderFilterIcon().element.click();
    await expect(columnHeaderArea.getHeaderFilterScrollable()).toBeVisible();

    await testScreenshot(page, 'headerFilter - before scroll.png');

    await columnHeaderArea.getHeaderFilterScrollable().evaluate((element) => {
      element.scrollTo(0, 10);
    });

    await testScreenshot(page, 'headerFilter - after scroll.png');
  });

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

  test.describe('generic.light', onlyTheme('generic.light'), () => {
    test('[T1336516] Field indicators align with the field caption in every area', async ({ page }) => {
      await createWidget(page, 'dxPivotGrid', {
        width: 1000,
        allowFiltering: true,
        allowSorting: true,
        showBorders: true,
        fieldChooser: {
          enabled: false,
        },
        fieldPanel: {
          showColumnFields: true,
          showDataFields: true,
          showFilterFields: true,
          showRowFields: true,
          allowFieldDragging: false,
          visible: true,
        },
        dataSource: {
          fields: [{
            caption: 'City',
            dataField: 'city',
            area: 'filter',
          }, {
            dataField: 'date',
            dataType: 'date',
            area: 'column',
          }, {
            groupName: 'date',
            groupInterval: 'year',
            expanded: true,
          }, {
            groupName: 'date',
            groupInterval: 'quarter',
            expanded: true,
          }, {
            groupName: 'date',
            groupInterval: 'month',
          }, {
            caption: 'Region',
            dataField: 'region',
            area: 'row',
          }, {
            caption: 'Sales',
            dataField: 'amount',
            dataType: 'number',
            summaryType: 'sum',
            area: 'data',
          }],
          store: [{
            region: 'Africa',
            city: 'Cairo',
            amount: 500,
            date: '2015-05-26',
          }, {
            region: 'South America',
            city: 'Lima',
            amount: 780,
            date: '2015-05-07',
          }],
        },
      });

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

      await expect(pivotGrid.getFilterHeaderArea().getHeaderFilterIcon().element).toBeAttached();
      await expect(pivotGrid.getColumnHeaderArea().getHeaderFilterIcon().element).toBeAttached();
      await expect(pivotGrid.getRowHeaderArea().getHeaderFilterIcon().element).toBeAttached();

      await testScreenshot(page, 'headerFilter - icon alignment.png', {
        element: pivotGrid.element,
        shouldTestInCompact: true,
      });
    });
  });
});
