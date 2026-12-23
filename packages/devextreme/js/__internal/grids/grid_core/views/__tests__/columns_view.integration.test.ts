import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import $ from '@js/core/renderer';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';

import {
  afterTest, beforeTest, createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';

const SCROLLER_SPACING_CLASS = 'dx-datagrid-scroller-spacing';

const createRows = (count: number): { id: number; name: string }[] => Array.from(
  { length: count },
  (_, index) => ({ id: index + 1, name: `name ${index + 1}` }),
);

const createGridWithScrolling = (
  scrolling: DataGridProperties['scrolling'],
): ReturnType<typeof createDataGrid> => createDataGrid({
  dataSource: createRows(100),
  columns: ['id', 'name'],
  height: 440,
  scrolling,
});

describe('ColumnsView getCell with a row index past the rendered rows (T1339673)', () => {
  beforeEach(() => {
    beforeTest();
  });

  afterEach(() => {
    afterTest();
  });

  it.each([
    { name: 'infinite mode', scrolling: { mode: 'infinite', legacyMode: false } },
    { name: 'virtual mode', scrolling: { mode: 'virtual', legacyMode: false } },
    { name: 'legacy virtual mode', scrolling: { mode: 'virtual', legacyMode: true } },
    { name: 'virtual row rendering', scrolling: { mode: 'standard', rowRenderingMode: 'virtual' } },
  ] as const)('should return no cell in $name', async ({ scrolling }) => {
    const { instance } = await createGridWithScrolling(scrolling);
    const visibleRowCount = instance.getVisibleRows().length;

    expect(visibleRowCount).toBeGreaterThan(0);

    const $cell = instance.getView('rowsView').getCell({ rowIndex: visibleRowCount, columnIndex: 0 });

    expect($cell).toBeUndefined();
  });

  it.each([
    { name: 'legacy infinite mode', scrolling: { mode: 'infinite', legacyMode: true } },
    { name: 'standard mode', scrolling: { mode: 'standard' } },
  ] as const)('should return the last rendered row cell in $name', async ({ scrolling }) => {
    const { instance } = await createGridWithScrolling(scrolling);
    const visibleRowCount = instance.getVisibleRows().length;

    const $cell = instance.getView('rowsView').getCell({ rowIndex: visibleRowCount, columnIndex: 0 });

    expect($cell?.get(0)).toBe($(instance.getCellElement(visibleRowCount - 1, 0)).get(0));
  });
});

describe('ColumnsView scroller spacing (T1306973)', () => {
  beforeEach(() => {
    beforeTest();
  });

  afterEach(() => {
    afterTest();
  });

  it('should toggle the scroller spacing class on the headers view', async () => {
    const { instance } = await createDataGrid({
      dataSource: [{ id: 1, a: 'a', b: 'b' }],
      columns: ['a', 'b'],
    });
    const columnHeadersView = instance.getView('columnHeadersView');

    columnHeadersView.setScrollerSpacing(15);

    expect(columnHeadersView.element()?.hasClass(SCROLLER_SPACING_CLASS)).toBe(true);
    expect(columnHeadersView.element()?.css('paddingInlineEnd')).toBe('15px');

    columnHeadersView.setScrollerSpacing(0);

    expect(columnHeadersView.element()?.hasClass(SCROLLER_SPACING_CLASS)).toBe(false);
  });

  it('should toggle the scroller spacing class on the footer view', async () => {
    const { instance } = await createDataGrid({
      dataSource: [{ id: 1, a: 'a', b: 'b' }],
      columns: ['a', 'b'],
      summary: {
        totalItems: [{ column: 'a', summaryType: 'count' }],
      },
    });
    const footerView = instance.getView('footerView');

    footerView.setScrollerSpacing(15);

    expect(footerView.element()?.hasClass(SCROLLER_SPACING_CLASS)).toBe(true);

    footerView.setScrollerSpacing(0);

    expect(footerView.element()?.hasClass(SCROLLER_SPACING_CLASS)).toBe(false);
  });
});
