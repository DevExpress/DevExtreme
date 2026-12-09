import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { scrollIntoView } from '../../../../helpers/dragUtils';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';
import HeaderFilter from '../../../../models/dataGrid/headers/headerFilter';
import { getData } from '../../helpers/generateDataSourceData';

test.describe('Header Filter', () => {
  test('HeaderFilter icon should be grayed out after the clearFilter call (T1193648)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [{
        ID: 1,
        Name: 'A',
      }, {
        ID: 2,
        Name: 'B',
      }],
      keyExpr: 'ID',
      showBorders: true,
      headerFilter: { visible: true },
      filterRow: { visible: true },
      columns: [{
        dataField: 'Name',
        filterValues: ['A'],
        filterValue: 'A',
      }],
      height: 140,
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    // act
    await dataGrid.apiClearFilter();

    // assert
    await testScreenshot(page, 'header-filter-icon-clear-filter.png', { element: dataGrid.element });
  });

  test('The header filter should fit inside the viewport if the grid is scrolled horizontally (T1156848)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      columns: ['Column1', 'Column2'],
      columnWidth: 250,
      width: 400,
      height: 400,
      headerFilter: { visible: true },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const filterIconElement = dataGrid.getHeaders()
      .getHeaderRow(0)
      .getHeaderCell(0)
      .getFilterIcon();

    // act
    await dataGrid.scrollBy({ left: 100 });
    await scrollIntoView(filterIconElement);
    await filterIconElement.click();

    // assert
    await testScreenshot(page, 'grid-header-filter-popup-T1156848.png', { element: DEFAULT_SELECTOR });
  });

  test('HeaderFilter popup screenshot', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: getData(20, 2),
      height: 400,
      showBorders: true,
      headerFilter: {
        visible: true,
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const headerCell = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(0);
    const filterIconElement = headerCell.getFilterIcon();

    await filterIconElement.click();
    // act
    await testScreenshot(page, 'header-filter-popup.png', { element: dataGrid.element });

    // assert
    await expect(new HeaderFilter(page).element.first()).toBeAttached();
  });

  test('DataGrid - Column Header filter does not properly work if the column caption contains double quotes (T1251768)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: getData(5, 1),
      headerFilter: {
        visible: true,
      },
      columns: [
        {
          dataField: 'Position',
          caption: '"סה"כ שולם"',
        },
        'FirstName',
      ],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const filterIconElement = dataGrid.getHeaders()
      .getHeaderRow(0)
      .getHeaderCell(0)
      .getFilterIcon();

    await filterIconElement.click();

    await testScreenshot(page, 'T1251768-header-filter-double-quotes.png', { element: dataGrid.element });
  });

  test('Data should be filtered if True is selected in the header filter when case sensitive is enabled (T1273020)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: {
        store: [
          { ID: 1, text: 'true' },
          { ID: 2, text: 'True' },
        ],
        langParams: {
          locale: 'en-US',
          collatorOptions: {
            sensitivity: 'case',
          },
        },
      },
      keyExpr: 'ID',
      showBorders: true,
      headerFilter: { visible: true },
    });

    // arrange
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const headerCell = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(1);
    const filterIconElement = headerCell.getFilterIcon();
    const headerFilter = new HeaderFilter(page);
    const buttons = headerFilter.getButtons();
    const list = headerFilter.getList();

    // act
    await filterIconElement.click();
    await list.getItem(0).element.click(); // Select first item with value 'true'
    await buttons.nth(0).click(); // Click OK

    await testScreenshot(page, 'T1273020-header-filter-with-case-sensitive-1.png', { element: dataGrid.element });

    // act
    await filterIconElement.click();
    await list.getItem(0).element.click(); // Deselect first item with value 'true'
    await list.getItem(1).element.click(); // Select second item with value 'True'
    await buttons.nth(0).click(); // Click OK

    await testScreenshot(page, 'T1273020-header-filter-with-case-sensitive-2.png', { element: dataGrid.element });
  });
});
