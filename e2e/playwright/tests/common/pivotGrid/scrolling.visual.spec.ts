/* eslint-disable no-param-reassign -- calculateCustomSummary sets the total on its options */
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { generateOptionMatrix } from '../../../helpers/generateOptionMatrix';
import { testScreenshot } from '../../../helpers/screenshots';
import PivotGrid from '../../../models/pivotGrid';
import { sales } from './data';
import { virtualData } from './virtualData';
import { dataOptions } from './virtualDataOptions';

const WHITE_SPACE_NORMAL_RULE = '.dx-pivotgrid .dx-pivotgrid-area-data tbody td { white-space: normal !important; }';

interface RowsSyncConfig {
  store: typeof virtualData;
  y2Width: number | undefined;
  width: number;
  useNative: boolean;
  mode: string;
}

test.describe('PivotGrid_scrolling', () => {
  [
    { useNative: true, mode: 'standart' },
    { useNative: false, mode: 'standart' },
  ].forEach(({ useNative, mode }) => {
    const createConfig = (width: number): RowsSyncConfig => ({
      store: virtualData,
      y2Width: dataOptions.data.y2.visible ? undefined : 1,
      width,
      useNative,
      mode,
    });

    test(`Rows syncronization with vertical scrollbar when scrolling{useNative=${useNative},mode=${mode}} and white-space cell is normal (T1081956)`, async ({ page }) => {
      await insertStylesheetRulesToPage(page, WHITE_SPACE_NORMAL_RULE);

      await createWidget(page, 'dxPivotGrid', (config) => ({
        dataSource: {
          store: config.store,
          retrieveFields: false,
          fields: [{
            area: 'data',
            dataType: 'string',
            summaryType: 'custom',
            calculateCustomSummary(options) {
              if (options.summaryProcess === 'calculate') {
                const item = options.value;
                options.totalValue = `<div>${item.value}</div>`;
              }
            },
          }, {
            dataField: 'y1path',
            area: 'row',
            width: 200,
            expanded: true,
          }, {
            dataField: 'y2code',
            area: 'row',
            width: config.y2Width,
          }, {
            dataField: 'x1code',
            area: 'column',
            expanded: true,
          }],
        },
        encodeHtml: false,
        showColumnTotals: false,
        height: 400,
        width: config.width,
        scrolling: {
          mode: config.mode as any,
          useNative: config.useNative,
        },
      }), DEFAULT_SELECTOR, { arg: createConfig(1200) });

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

      await pivotGrid.scrollBy({ top: 300000 });
      await pivotGrid.scrollBy({ top: 100000 });
      await pivotGrid.scrollBy({ top: -150 });

      await testScreenshot(page, `PivotGrid rows sync dir=vertical,useNative=${useNative},mode=${mode}.png`, { element: DEFAULT_SELECTOR });
    });

    test(`Rows syncronization with both scrollbars when scrolling{useNative=${useNative},mode=${mode}} and white-space cell is normal (T1081956)`, async ({ page }) => {
      await insertStylesheetRulesToPage(page, WHITE_SPACE_NORMAL_RULE);

      await createWidget(page, 'dxPivotGrid', (config) => ({
        dataSource: {
          store: config.store,
          retrieveFields: false,
          fields: [{
            area: 'data',
            dataType: 'string',
            summaryType: 'custom',
            calculateCustomSummary(options) {
              if (options.summaryProcess === 'calculate') {
                const item = options.value;
                options.totalValue = `<div>${item.value}</div>`;
              }
            },
          }, {
            dataField: 'y1path',
            area: 'row',
            width: 200,
            expanded: true,
          }, {
            dataField: 'y2code',
            area: 'row',
            width: config.y2Width,
          }, {
            dataField: 'x1code',
            area: 'column',
            expanded: true,
          }],
        },
        encodeHtml: false,
        showColumnTotals: false,
        height: 400,
        width: config.width,
        scrolling: {
          mode: config.mode as any,
          useNative: config.useNative,
        },
      }), DEFAULT_SELECTOR, { arg: createConfig(800) });

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

      await pivotGrid.scrollBy({ top: 300000 });
      await pivotGrid.scrollBy({ top: 100000 });
      await pivotGrid.scrollBy({ top: -150 });

      await testScreenshot(page, `PivotGrid rows sync dir=both,useNative=${useNative},mode=${mode}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  generateOptionMatrix({
    height: [450, 350],
    useNative: [false, true],
  }).forEach(({ height, useNative }) => {
    test(`Rows content dont hide under vertical scrollbar when scrolling{useNative=${useNative}},height=100% (${height}px) (T1290313)`, async ({ page }) => {
      await insertStylesheetRulesToPage(page, `#parentContainer { height: ${height}px; }`);

      await createWidget(page, 'dxPivotGrid', {
        height: '100%',
        showBorders: true,
        scrolling: {
          useNative,
          mode: 'standard',
        },
        dataSource: {
          fields: [{
            dataField: 'rowField',
            area: 'row',
          }, {
            dataField: 'dataField',
            area: 'data',
          }, {
            dataField: 'dataField',
            area: 'data',
          }],
          store: Array.from({ length: 9 }).map((_, id) => ({
            id,
            rowField: id > 7 ? 'row '.repeat(id) : `row ${id}`,
            dataField: 47,
          })),
        },
      });

      await testScreenshot(
        page,
        `PivotGrid rows content height=100%(${height}px),useNative=${useNative}.png`,
        { element: DEFAULT_SELECTOR },
      );
    });
  });

  generateOptionMatrix({
    rtlEnabled: [false, true],
    nativeScrolling: [false, true],
  }).forEach(({ rtlEnabled, nativeScrolling }) => {
    test(`Should set margin for scroll-bar correctly (T1214743) (rtlEnabled = ${rtlEnabled}, nativeScrolling = ${nativeScrolling})`, async ({ page }) => {
      await createWidget(page, 'dxPivotGrid', (config) => ({
        height: 400,
        scrolling: { useNative: config.nativeScrolling },
        showBorders: true,
        rtlEnabled: config.rtlEnabled,
        dataSource: {
          fields: [{
            caption: 'Region',
            width: 120,
            dataField: 'region',
            area: 'row',
          }, {
            caption: 'City',
            dataField: 'city',
            width: 150,
            area: 'row',
            selector(data: { city: string; country: string }): string {
              return `${data.city} (${data.country})`;
            },
          }, {
            dataField: 'date',
            dataType: 'date',
            area: 'column',
          }, {
            caption: 'Sales',
            dataField: 'amount',
            dataType: 'number',
            summaryType: 'sum',
            format: 'currency',
            area: 'data',
          }],
          store: config.store,
        },
      }), DEFAULT_SELECTOR, { arg: { rtlEnabled, nativeScrolling, store: sales } });

      const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

      const firstCellToClick = pivotGrid.getRowsArea().getCell(1);
      await firstCellToClick.click();
      await testScreenshot(page, `scrollbar-margin_step-0_useNative-${nativeScrolling}_rtl-${rtlEnabled}`, { element: pivotGrid.element });

      const secondCellToClick = pivotGrid.getRowsArea().getCell(6);
      await secondCellToClick.click();
      await testScreenshot(page, `scrollbar-margin_step-1_useNative-${nativeScrolling}_rtl-${rtlEnabled}`, { element: pivotGrid.element });

      await secondCellToClick.click();
      await testScreenshot(page, `scrollbar-margin_step-2_useNative-${nativeScrolling}_rtl-${rtlEnabled}`, { element: pivotGrid.element });
    });
  });
});
