import type { Page } from '@playwright/test';
import type { ColumnCellTemplateData, Properties } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { insertStylesheetRulesToPage, removeStylesheetRulesFromPage } from '../../../helpers/domUtils';
import { dragToOffset } from '../../../helpers/dragUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import DataGrid from '../../../models/dataGrid';
import { expectClass } from '../../../models/internal/classMatcher';
import type { ColumnViewTemplateOptions } from '../helpers/asyncTemplates';

function getData(rowCount: number, colCount: number): Record<string, string>[] {
  const items: Record<string, string>[] = [];
  for (let i = 0; i < rowCount; i += 1) {
    const item: Record<string, string> = {};
    for (let j = 0; j < colCount; j += 1) {
      item[`field_${j}`] = `val_${i}_${j}`;
    }
    items.push(item);
  }

  return items;
}

async function getTestLoadCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as any).testLoadCount as number);
}

// A virtual grid loads and renders the rows of a new scroll position a moment after the scroll.
async function waitForScrollRender(dataGrid: DataGrid): Promise<void> {
  await expect.poll(() => dataGrid.isReady()).toBe(true);
  await expect.poll(() => dataGrid.isViewportRowsRenderPending()).toBe(false);
}

const getRightPadding = async (dataGrid: DataGrid): Promise<number> => {
  const padding = await dataGrid.getHeaders().element
    .evaluate((element) => getComputedStyle(element).paddingRight);
  return parseFloat(padding);
};

test.describe('Scrolling', () => {
  test('Headers should have a border before the scrollbar gutter when the vertical scrollbar occupies space (T1306973)', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const rtlEnabled of [false, true]) {
      await test.step(`rtlEnabled = ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await removeStylesheetRulesFromPage(page);
        await insertStylesheetRulesToPage(page, `
          ::-webkit-scrollbar { -webkit-appearance: none; width: 14px; height: 14px; }
          ::-webkit-scrollbar-thumb { background-color: rgba(0, 0, 0, .5); border-radius: 7px; }
          ::-webkit-scrollbar-track { background-color: #fafafa; border-${rtlEnabled ? 'right' : 'left'}: 1px solid #e0e0e0; }
        `);

        await createWidget(page, 'dxDataGrid', {
          rtlEnabled,
          width: 700,
          height: 300,
          showBorders: true,
          dataSource: getData(30, 5),
          columns: ['field_0', 'field_1', 'field_2', 'field_3', 'field_4'],
          filterRow: {
            visible: true,
          },
          summary: {
            totalItems: [{
              column: 'field_0',
              summaryType: 'count',
            }],
          },
          scrolling: {
            useNative: true,
          },
        });

        // arrange, act
        await expect.poll(() => dataGrid.isReady()).toBe(true);

        const headersElement = dataGrid.getHeaders().element;
        const padding = parseFloat(await headersElement.evaluate(
          (element, isRtl) => getComputedStyle(element)[isRtl ? 'paddingLeft' : 'paddingRight'],
          rtlEnabled,
        ));

        // assert
        await expectClass(headersElement, 'dx-datagrid-scroller-spacing');
        expect(padding).toBe(14);

        await testScreenshot(
          page,
          `grid-headers-scroller-spacing-border${rtlEnabled ? '-rtl' : ''}.png`,
          { element: DEFAULT_SELECTOR },
        );
      });
    }
  });

  test('Header container should have padding-right after expanding the master row with a detail grid when using native scrolling (T1004507)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (): Properties => ({
      width: 150,
      height: 300,
      columnMinWidth: 100,
      dataSource: [{
        id: 0, field1: 'test1', field2: 'test2', field3: 'test3',
      }],
      keyExpr: 'id',
      columns: ['field1', 'field2', 'field3'],
      scrolling: {
        useNative: true,
      },
      masterDetail: {
        enabled: true,
        template(): any {
          return ($('<div>') as any).dxDataGrid({
            dataSource: [
              {
                id: 0, field1: 'test11', field2: 'test21', field3: 'test31',
              },
              {
                id: 1, field1: 'test12', field2: 'test22', field3: 'test32',
              },
              {
                id: 2, field1: 'test13', field2: 'test23', field3: 'test33',
              },
              {
                id: 3, field1: 'test14', field2: 'test24', field3: 'test34',
              },
              {
                id: 4, field1: 'test15', field2: 'test25', field3: 'test35',
              },
            ],
            columns: ['field1', 'field2', 'field3'],
            columnMinWidth: 100,
            keyExpr: 'id',
          });
        },
      },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    // act
    await dataGrid.getDataRow(0).getCommandCell(0).element.click();

    // assert
    await dataGrid.getDataRow(0).expectExpanded();

    // act
    await dataGrid.scrollTo({ left: 180 });
    await dataGrid.scrollTo({ left: 210 });
    const scrollBarWidth = await dataGrid.getScrollbarWidth(false);

    await page.setViewportSize({ width: 600, height: 250 });

    // assert
    await expect.poll(() => getRightPadding(dataGrid)).toBe(scrollBarWidth);

    await testScreenshot(page, 'grid-column-lines-alignment-master-grid-horizontal-scrolling.png', { element: DEFAULT_SELECTOR });
  });

  test('Header container should have padding-right if grid has max-height and scrollbar is shown', async ({ page }) => {
    await page.evaluate((selector) => {
      $(selector).css('max-height', '200px');
    }, DEFAULT_SELECTOR);

    await createWidget(page, 'dxDataGrid', {
      width: 400,
      showBorders: true,
      scrolling: {
        useNative: true,
      },
      dataSource: [
        {
          id: 0, field1: 'test1', field2: 'test2', field3: 'test3',
        },
        {
          id: 1, field1: 'test1', field2: 'test2', field3: 'test3',
        },
        {
          id: 2, field1: 'test1', field2: 'test2', field3: 'test3',
        },
        {
          id: 3, field1: 'test1', field2: 'test2', field3: 'test3',
        },
        {
          id: 4, field1: 'test1', field2: 'test2', field3: 'test3',
        },
        {
          id: 5, field1: 'test1', field2: 'test2', field3: 'test3',
        },
      ],
      keyExpr: 'id',
      columns: ['field1', 'field2', 'field3'],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    // act
    const scrollBarWidth = await dataGrid.getScrollbarWidth(false);

    await dataGrid.scrollBy({ top: 20 });

    // assert
    await expect.poll(() => getRightPadding(dataGrid)).toBe(scrollBarWidth);
    await expect.poll(() => dataGrid.getScrollTop()).toBe(20);

    await testScreenshot(page, 'grid-header-row-scrollbar-padding.png', { element: DEFAULT_SELECTOR });
  });

  // T1129252
  test('The data should display correctly after changing the dataSource and focusedRowIndex options when scroll position is at the end', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      height: 250,
      width: 200,
      keyExpr: 'id',
      dataSource: [...new Array(100)].map((_, index) => ({ id: index, text: `item ${index}` })),
      columnWidth: 100,
      focusedRowEnabled: true,
      focusedRowIndex: 99,
      scrolling: {
        mode: 'virtual',
      },
    });

    // arrange
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    const scrollToBottom = async (): Promise<void> => {
      await dataGrid.scrollTo({ top: 100000 });
      await expect.poll(() => dataGrid.isReady()).toBe(true);
    };

    await scrollToBottom();

    // act
    await dataGrid.option({
      focusedRowIndex: -1,
      dataSource: [...new Array(100)].map((_, index) => ({ id: index, text: `item ${index}` })),
    });

    // assert
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await expect.poll(() => dataGrid.apiGetTopVisibleRowData()).toEqual({ id: 96, text: 'item 96' });
    await testScreenshot(page, 'grid-virtual-scrolling-T1129252.png', { element: DEFAULT_SELECTOR });
  });

  test.describe(() => {
    test.use({ browserSize: [800, 800] });

    // T1166649
    test('The scroll position of a fixed table should be synchronized with the main table when fast scrolling to the end', async ({ page }) => {
      await createWidget(page, 'dxDataGrid', {
        dataSource: [...new Array(1000)].map((_, index) => ({ id: index, text: `item ${index}` })),
        keyExpr: 'id',
        showRowLines: true,
        height: 600,
        scrolling: {
          mode: 'virtual',
          useNative: false,
        },
        editing: {
          mode: 'row',
          allowUpdating: true,
          allowDeleting: true,
          useIcons: true,
        },
        columnFixing: {
          enabled: true,
        },
        columns: [{
          type: 'buttons',
          fixedPosition: 'left',
        }, 'id', 'text'],
      });

      // arrange
      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
      const scrollbarVerticalThumbTrack = dataGrid.getScrollBarThumbTrack('vertical');

      // act
      await scrollbarVerticalThumbTrack.hover();
      await dragToOffset(page, scrollbarVerticalThumbTrack, 0, 600);
      // The rows of the end render a moment after the scroll.
      await waitForScrollRender(dataGrid);

      await testScreenshot(page, 'grid-virtual-scrolling_with_fixed_columns-T1166649.png', { element: 'tr[aria-rowindex="999"]' });
      // assert
    });

    // T1089634
    test('The page should not be changed when hiding/showing the grid view after the data has been edited', async ({ page }) => {
      await page.evaluate(() => {
        (window as any).testLoadCount = 0;

        $('body').css({
          minHeight: '100px',
          minWidth: '100px',
        });
      });

      await createWidget(page, 'dxDataGrid', (): Properties => ({
        height: 500,
        dataSource: {
          load() {
            ((window as any).testLoadCount as number) += 1;

            return new Array(200).fill(null).map((_, index) => ({ id: index, field1: `item1 ${index}`, field2: `item2 ${index}` }));
          },
          key: 'id',
        } as any, // todo check
        editing: {
          mode: 'batch',
          allowUpdating: true,
        },
        scrolling: {
          mode: 'virtual',
        },
      }));

      // arrange
      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

      // assert
      await expect.poll(() => dataGrid.isReady()).toBe(true);

      // act
      await dataGrid.scrollTo({ top: 500 });

      // assert
      await expect.poll(() => dataGrid.isReady()).toBe(true);

      await testScreenshot(page, 'T1089634-virtual-scrolling-1.png');

      // act
      await dataGrid.apiEditCell(5, 1);
      await dataGrid.apiCellValue(5, 1, 'test');

      // act - simulate click on button
      await dataGrid.hide();
      await page.locator('body').click();

      await testScreenshot(page, 'T1089634-virtual-scrolling-2.png');

      // act
      await dataGrid.show();

      await testScreenshot(page, 'T1089634-virtual-scrolling-3.png');

      // assert
      await expect.poll(() => getTestLoadCount(page)).toBe(1);
    });
  });
});

test.describe('Remote Scrolling', () => {
  // T1152498
  test('the markup should be correct for continuous scrolling when there is a fixed column with cellTemplate (React)', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const scrollingMode of ['infinite', 'virtual'] as const) {
      await test.step(`scrollingMode = ${scrollingMode}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', (mode): Properties => ({
          dataSource: [...new Array(500)].map((_, index) => ({ id: index, text: `item ${index}` })),
          keyExpr: 'id',
          height: 440,
          width: 800,
          renderAsync: false,
          templatesRenderAsynchronously: true,
          columnFixing: {
            // @ts-expect-error private option
            legacyMode: true,
          },
          customizeColumns(columns) {
            /* eslint-disable no-param-reassign */
            columns[0].width = 70;
            columns[0].fixed = true;
            columns[0].cellTemplate = '#test';
            /* eslint-enable no-param-reassign */
          },
          scrolling: {
            mode,
          },
        }), DEFAULT_SELECTOR, { arg: scrollingMode });

        // arrange
        await expect.poll(() => dataGrid.isReady()).toBe(true);

        // simulating async rendering in React
        await page.evaluate((gridSelector) => {
          const dataGridInstance = ($(gridSelector) as any).dxDataGrid('instance');

          // eslint-disable-next-line no-underscore-dangle
          dataGridInstance.getView('rowsView')._templatesCache = {};

          // eslint-disable-next-line no-underscore-dangle
          dataGridInstance._getTemplate = () => ({
            render(options: ColumnViewTemplateOptions<ColumnCellTemplateData>) {
              // The template renders after the grid, like an asynchronous template of a framework.
              // eslint-disable-next-line no-restricted-syntax
              setTimeout(() => {
                ($(options.container) as any).append(($('<div/>') as any).text(options.model.value));
                options.deferred?.resolve();
              }, 1000);
            },
          });

          dataGridInstance.repaint();
        }, DEFAULT_SELECTOR);

        await expect.poll(() => dataGrid.isReady()).toBe(true);

        // act
        await dataGrid.scrollTo({ top: 200 });
        await dataGrid.scrollTo({ top: 600 });
        await expect.poll(() => dataGrid.isReady()).toBe(true);
        await expect.poll(() => dataGrid.isVirtualRowIntersectViewport()).toBe(false);
        await expect(dataGrid.getFixedDataCell(12, 0).element).toHaveText('12');
        await expect(dataGrid.getFixedDataCell(19, 0).element).toHaveText('19');

        // assert
        await testScreenshot(page, `grid-${scrollingMode}-scrolling-T1152498.png`, { element: DEFAULT_SELECTOR });
      });
    }
  });

  test.describe(() => {
    test.use({ browserSize: [800, 200] });

    // T1136896
    test('Editing buttons should rerender correctly after scrolling if repaintChangesOnly=true', async ({ page }) => {
      const data = [...new Array(14)].map((_, i) => ({
        id: i + 1,
      }));

      await createWidget(page, 'dxDataGrid', {
        height: 200,
        // @ts-expect-error private option
        loadingTimeout: null,
        dataSource: data,
        keyExpr: 'id',
        scrolling: {
          mode: 'virtual',
        },
        editing: {
          mode: 'row',
          allowUpdating: true,
          allowDeleting: true,
        },
        repaintChangesOnly: true,
      });

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

      await dataGrid.scrollBy({ top: 1000 });

      await dataGrid.apiEditRow(3); // row with id=12

      await dataGrid.scrollBy({ top: -1000 });
      await dataGrid.scrollBy({ top: 1000 });

      await dataGrid.scrollBy({ top: -1 });

      await testScreenshot(page, 'T1136896-virtual-scrolling_editing-buttons.png', { element: DEFAULT_SELECTOR });
    });
  });

  // T1194796
  test('The row alternation should display correctly when grouping and virtual scrolling are enabled', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => ({
      dataSource: new Array(20).fill(null).map((_, index) => ({
        groupField: index < 2 ? index : 2,
        field: `test${index}`,
      })),
      height: 400,
      paging: {
        pageSize: 5,
      },
      columns: [{ dataField: 'groupField', groupIndex: 0 }, 'field'],
      rowAlternationEnabled: true,
      grouping: { autoExpandAll: true },
      scrolling: { mode: 'virtual', useNative: false },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);
    await expect.poll(() => dataGrid.hasScrollable()).toBe(true);

    // act
    await dataGrid.scrollTo({ top: 100 });
    await dataGrid.scrollTo({ top: 200 });
    await dataGrid.scrollTo({ top: 300 });
    await dataGrid.scrollTo({ top: 400 });

    // assert
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await testScreenshot(page, 'T1194796-row-alternation-with-grouping-and-virtual-scrolling.png', { element: DEFAULT_SELECTOR });
  });

  test('DataGrid - Gray boxes appear when the push method is used to remove rows in infinite scrolling mode (T1240079)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => {
      const data = [
        { id: 1, text: 'text 1' },
        { id: 2, text: 'text 2' },
      ];
      const dataSource = {
        reshapeOnPush: true,
        store: new (window as any).DevExpress.data.CustomStore({
          key: 'id',
          loadMode: 'raw',
          load: () => Promise.resolve(data),
        }),
      };

      return {
        dataSource,
        showBorders: true,
        scrolling: {
          mode: 'infinite',
        },
        height: 300,
      };
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const data = [
      { id: 1, text: 'text 1' },
      { id: 2, text: 'text 2' },
    ];
    const changes = data.map((item) => ({
      type: 'remove',
      key: item.id,
    }));

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.apiPush(changes);
    // The data source applies pushed changes a moment later, all at once.
    await expect.poll(async () => (await dataGrid.apiGetVisibleRows()).length).toBe(0);
    await testScreenshot(page, 'T1240079.png', { element: dataGrid.element });
  });

  test('DataGrid - Gray rows stay visible when repaintChangesOnly is true and the data source changes to an empty array (T1338951)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: getData(1000, 2).map((item, index) => ({ ...item, id: index })),
      keyExpr: 'id',
      columns: ['field_0', 'field_1'],
      repaintChangesOnly: true,
      showBorders: true,
      scrolling: {
        mode: 'virtual',
      },
      height: 400,
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await dataGrid.scrollTo({ top: 3000 });
    await waitForScrollRender(dataGrid);

    await dataGrid.option('dataSource', []);
    await expect.poll(async () => (await dataGrid.apiGetVisibleRows()).length).toBe(0);
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await expect.poll(() => dataGrid.isVirtualRowIntersectViewport()).toBe(false);
    await testScreenshot(page, 'T1338951.png', { element: dataGrid.element });
  });

  // T1270354
  test('Virtual scrolling - Scrolling to the bottom should work correctly when there is a grouping and a summary', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const useNative of [true, false]) {
      await test.step(`useNative = ${useNative}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [...new Array(50)]
            .fill(null)
            .map((_, index) => ({
              id: index,
              machine: index,
              totalTime: 1,
            })),
          keyExpr: 'id',
          showBorders: true,
          height: 400,
          width: '100%',
          columns: [
            {
              dataField: 'machine',
              groupIndex: 0,
            }, {
              dataField: 'totalTime',
            },
          ],
          scrolling: {
            mode: 'virtual',
            useNative,
          },
          grouping: {
            autoExpandAll: false,
          },
          summary: {
            totalItems: [
              {
                column: 'totalTime',
                summaryType: 'sum',
              },
            ],
          },
        });

        await expect.poll(() => dataGrid.isReady()).toBe(true);

        await dataGrid.scrollBy({ top: 10000 });

        await testScreenshot(page, `T1270354-virtual-${useNative ? 'native' : 'simulated'}-scrolling-with-grouping-and-summary.png`, { element: DEFAULT_SELECTOR });
      });
    }
  });
});
