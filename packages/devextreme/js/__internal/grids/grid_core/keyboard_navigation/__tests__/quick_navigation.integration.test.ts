import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import type { DataGridInstance } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { ScrollOffset } from '@ts/grids/grid_core/keyboard_navigation/types';

import {
  getKeyboardNavigationController,
  triggerKeyDown,
  triggerPointerDown,
} from './helpers/utils';

const ROW_COUNT = 200;

const TOP_POSITION = 0;
const MIDDLE_POSITION = 1000;
const BOTTOM_POSITION = 3700;

const VIRTUAL_COLUMN_COUNT = 30;
const VIRTUAL_COLUMN_WIDTH = 100;
const GRID_WIDTH = 300;
const MAX_HORIZONTAL_OFFSET = (VIRTUAL_COLUMN_COUNT + 1) * VIRTUAL_COLUMN_WIDTH - GRID_WIDTH;

const RESIZE_TIMEOUT = 300;
const COLUMN_RENDERING_TIMEOUT = 50;

const FOCUSED_LAST_CELL_EVENTS = [
  `changing 0:0 -> ${ROW_COUNT - 1}:${VIRTUAL_COLUMN_COUNT}`,
  `changed ${ROW_COUNT - 1}`,
];

interface FocusedCell {
  rowKey: number;
  columnIndex: number;
}

const getFocusedCell = (): FocusedCell | undefined => {
  const cell = document.activeElement as HTMLTableCellElement | null;
  const row = cell?.closest<HTMLTableRowElement>('tr.dx-data-row');

  return row && cell
    ? {
      rowKey: Number(row.getAttribute('aria-rowindex')) - 1,
      columnIndex: Number(cell.getAttribute('aria-colindex')) - 1,
    }
    : undefined;
};

const renderRowsAt = (instance: DataGridInstance, position: number): void => {
  // @ts-expect-error
  instance.getController('data').setViewportPosition(position);
  jest.runAllTimers();
};

const focusCell = (instance: DataGridInstance, { rowKey, columnIndex }: FocusedCell): void => {
  const rowIndex = instance.getRowIndexByKey(rowKey);
  const cell = instance.getCellElement(rowIndex, columnIndex) as unknown as HTMLElement;

  triggerPointerDown(cell);
  jest.runAllTimers();
};

const pressCtrlKey = (instance: DataGridInstance, keyName: 'end' | 'home'): void => {
  triggerKeyDown(instance, keyName, document.activeElement, { ctrlKey: true });
  jest.runAllTimers();
};

const createGridWithRows = async (): Promise<DataGridInstance> => {
  const { instance } = await createDataGrid({
    dataSource: Array.from({ length: ROW_COUNT }, (_, id) => ({ id, name: `Row ${id}` })),
    height: 400,
    columns: ['id', 'name'],
    scrolling: { mode: 'virtual' },
  });

  return instance;
};

const createGridWithVirtualColumns = async (
  options: DataGridProperties = {},
): Promise<DataGridInstance> => {
  const dataFields = Array.from({ length: VIRTUAL_COLUMN_COUNT }, (_, index) => `field${index}`);
  const { instance } = await createDataGrid({
    dataSource: Array.from({ length: ROW_COUNT }, (_, id) => ({
      id,
      ...Object.fromEntries(dataFields.map((dataField) => [dataField, `${id} ${dataField}`])),
    })),
    height: 400,
    width: GRID_WIDTH,
    columnWidth: VIRTUAL_COLUMN_WIDTH,
    columns: ['id', ...dataFields],
    scrolling: { mode: 'virtual', columnRenderingMode: 'virtual' },
    ...options,
  });

  return instance;
};

interface ScrollHandler {
  _handleScroll: (e: { component: unknown; scrollOffset: { top: number; left: number } }) => void;
}

const scrollRowsViewTo = (instance: DataGridInstance, top: number): void => {
  const rowsView = instance.getView('rowsView') as unknown as ScrollHandler;

  rowsView._handleScroll({
    component: instance.getScrollable(),
    scrollOffset: { top, left: 0 },
  });
  jest.runAllTimers();
};

const raiseScrollEventInsideScrollTo = (instance: DataGridInstance): void => {
  const scrollable = instance.getScrollable();
  const rowsView = instance.getView('rowsView') as unknown as ScrollHandler;
  const controller = getKeyboardNavigationController(instance);
  const scrollOffset = { top: TOP_POSITION, left: 0 };

  jest.spyOn(controller, '_getMaxVerticalOffset').mockReturnValue(BOTTOM_POSITION);
  jest.spyOn(controller, '_getMaxHorizontalOffset').mockReturnValue(MAX_HORIZONTAL_OFFSET);
  jest.spyOn(scrollable, 'scrollLeft').mockImplementation(() => scrollOffset.left);
  jest.spyOn(scrollable, 'scrollTo').mockImplementation(({ top, left }: ScrollOffset) => {
    scrollOffset.top = top ?? scrollOffset.top;
    scrollOffset.left = left ?? scrollOffset.left;
    // @ts-expect-error
    instance.getController('data').setViewportPosition(scrollOffset.top);
    rowsView._handleScroll({ component: scrollable, scrollOffset: { ...scrollOffset } });
  });
};

const trackFocusedCellEvents = (): { events: string[]; options: DataGridProperties } => {
  const events: string[] = [];

  return {
    events,
    options: {
      onFocusedCellChanging: ({
        prevRowIndex, prevColumnIndex, newRowIndex, newColumnIndex,
      }): void => {
        events.push(`changing ${prevRowIndex}:${prevColumnIndex} -> ${newRowIndex}:${newColumnIndex}`);
      },
      onFocusedCellChanged: ({ rowIndex }): void => { events.push(`changed ${rowIndex}`); },
    },
  };
};

describe('Quick navigation with virtual scrolling while the target row is not rendered', () => {
  beforeEach(() => {
    beforeTest();
    jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
  });

  afterEach(() => {
    afterTest();
    jest.restoreAllMocks();
  });

  interface QuickNavigationCase {
    keyName: 'end' | 'home';
    startPosition: number;
    start: FocusedCell;
    targetPosition: number;
    target: FocusedCell;
  }

  it.each<QuickNavigationCase>([
    {
      keyName: 'end',
      startPosition: TOP_POSITION,
      start: { rowKey: 0, columnIndex: 0 },
      targetPosition: BOTTOM_POSITION,
      target: { rowKey: ROW_COUNT - 1, columnIndex: 1 },
    },
    {
      keyName: 'home',
      startPosition: BOTTOM_POSITION,
      start: { rowKey: ROW_COUNT - 1, columnIndex: 1 },
      targetPosition: TOP_POSITION,
      target: { rowKey: 0, columnIndex: 0 },
    },
  ])('should focus the target cell after Ctrl+$keyName once its row is rendered', async ({
    keyName, startPosition, start, targetPosition, target,
  }) => {
    const instance = await createGridWithRows();
    renderRowsAt(instance, startPosition);
    focusCell(instance, start);

    pressCtrlKey(instance, keyName);
    renderRowsAt(instance, MIDDLE_POSITION);
    renderRowsAt(instance, targetPosition);

    expect(getFocusedCell()).toEqual(target);
  });

  it('should focus the last cell after Ctrl+End once both the virtual columns and the row are rendered', async () => {
    const instance = await createGridWithVirtualColumns();
    focusCell(instance, { rowKey: 0, columnIndex: 0 });
    jest.spyOn(getKeyboardNavigationController(instance), '_getMaxHorizontalOffset').mockReturnValue(MAX_HORIZONTAL_OFFSET);
    jest.spyOn(instance.getScrollable(), 'scrollLeft').mockReturnValue(MAX_HORIZONTAL_OFFSET);

    pressCtrlKey(instance, 'end');
    // @ts-expect-error
    instance.getController('columns').setScrollPosition(MAX_HORIZONTAL_OFFSET);
    jest.runAllTimers();
    renderRowsAt(instance, BOTTOM_POSITION);

    expect(getFocusedCell()).toEqual({ rowKey: ROW_COUNT - 1, columnIndex: VIRTUAL_COLUMN_COUNT });
  });

  it('should raise onFocusedCellChanging before onFocusedCellChanged after Ctrl+End without waiting for a postponed resize', async () => {
    const { events, options } = trackFocusedCellEvents();
    const instance = await createGridWithVirtualColumns(options);
    focusCell(instance, { rowKey: 0, columnIndex: 0 });
    raiseScrollEventInsideScrollTo(instance);
    events.length = 0;

    triggerKeyDown(instance, 'end', document.activeElement, { ctrlKey: true });
    jest.advanceTimersByTime(RESIZE_TIMEOUT - 1);

    expect(events).toEqual(FOCUSED_LAST_CELL_EVENTS);

    jest.runAllTimers();

    expect(events).toEqual(FOCUSED_LAST_CELL_EVENTS);
  });

  it('should raise onFocusedCellChanging before onFocusedCellChanged after Ctrl+End when the virtual columns are rendered on a timeout', async () => {
    const { events, options } = trackFocusedCellEvents();
    const instance = await createGridWithVirtualColumns(options);
    focusCell(instance, { rowKey: 0, columnIndex: 0 });
    raiseScrollEventInsideScrollTo(instance);
    // @ts-expect-error
    jest.spyOn(instance.getController('columns'), 'getScrollingTimeout').mockReturnValue(COLUMN_RENDERING_TIMEOUT);
    events.length = 0;

    pressCtrlKey(instance, 'end');

    expect(events).toEqual(FOCUSED_LAST_CELL_EVENTS);
  });

  it('should not move focus to the last cell when the user clicks before its row is rendered', async () => {
    const instance = await createGridWithRows();
    focusCell(instance, { rowKey: 0, columnIndex: 0 });

    pressCtrlKey(instance, 'end');
    triggerPointerDown(document.body);
    renderRowsAt(instance, BOTTOM_POSITION);

    expect(getFocusedCell()).toBeUndefined();
  });

  it('should not move focus to the last cell when the user scrolls away before its row is rendered', async () => {
    const instance = await createGridWithRows();
    focusCell(instance, { rowKey: 0, columnIndex: 0 });

    pressCtrlKey(instance, 'end');
    scrollRowsViewTo(instance, MIDDLE_POSITION);
    renderRowsAt(instance, BOTTOM_POSITION);

    expect(getFocusedCell()).toBeUndefined();
  });
});
