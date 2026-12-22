import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import type { Properties as TreeListProperties } from '@js/ui/tree_list';
import type { DataGridInstance } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { DataController } from '@ts/grids/grid_core/data_controller/data_controller';
import type { VirtualScrollingDataControllerExtension } from '@ts/grids/grid_core/virtual_scrolling/types';
import type { TreeListInstance } from '@ts/grids/tree_list/__tests__/__mock__/helpers/utils';
import {
  afterTest as afterTreeListTest,
  createTreeList,
} from '@ts/grids/tree_list/__tests__/__mock__/helpers/utils';

const ROWS = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, name: `Name ${index + 1}` }));

const SCROLLING_CASES: { caseName: string; scrolling: DataGridProperties['scrolling'] }[] = [
  { caseName: 'virtual scrolling', scrolling: { mode: 'virtual' } },
  { caseName: 'infinite scrolling', scrolling: { mode: 'infinite' } },
  { caseName: 'virtual row rendering with standard scrolling', scrolling: { mode: 'standard', rowRenderingMode: 'virtual' } },
];

const getVirtualRowCount = (): number => document
  .querySelectorAll('.dx-datagrid-rowsview .dx-virtual-row')
  .length;

const SHORT_ROW_HEIGHT = 40;
const TALL_ROW_HEIGHT = 80;
const WRAPPED_SHORT_ROW_HEIGHT = 120;
const LAST_SHORT_ROW_INDEX = 50;
const SCROLL_TOP = 8000;

const RESIZE_UPDATE_COUNT = 3;

const ROW_HEIGHT_UPDATING_SCROLLING_CASES: typeof SCROLLING_CASES = [
  {
    caseName: 'legacy virtual scrolling',
    scrolling: { mode: 'virtual', legacyMode: true } as DataGridProperties['scrolling'],
  },
  { caseName: 'standard scrolling', scrolling: { mode: 'standard' } },
];

const TREE_LIST_SCROLLING_CASES = SCROLLING_CASES.filter(({ scrolling }) => scrolling?.mode !== 'infinite');

let areRowsWrapped = false;

const WORD_WRAP_ROWS = Array.from({ length: 1000 }, (_, index) => ({ id: index + 1, parentId: 0, name: `Name ${index + 1}` }));

type GridInstance = DataGridInstance | TreeListInstance;

const WIDGET_CASES: {
  widgetName: string;
  createWidget: (options: DataGridProperties) => Promise<{ instance: GridInstance }>;
  afterWidgetTest: () => void;
  scrollingCases: typeof SCROLLING_CASES;
}[] = [
  {
    widgetName: 'DataGrid',
    createWidget: createDataGrid,
    afterWidgetTest: afterTest,
    scrollingCases: SCROLLING_CASES,
  },
  {
    widgetName: 'TreeList',
    createWidget: (options) => createTreeList(options as TreeListProperties),
    afterWidgetTest: afterTreeListTest,
    scrollingCases: TREE_LIST_SCROLLING_CASES,
  },
];

const getRowHeight = (rowIndex: number): number => {
  if (rowIndex > LAST_SHORT_ROW_INDEX) {
    return TALL_ROW_HEIGHT;
  }

  return areRowsWrapped ? WRAPPED_SHORT_ROW_HEIGHT : SHORT_ROW_HEIGHT;
};

const mockLayout = (): void => {
  areRowsWrapped = false;
  jest.spyOn(Element.prototype, 'getClientRects')
    .mockImplementation((): DOMRectList => [new DOMRect()] as unknown as DOMRectList);
  jest.spyOn(HTMLTableRowElement.prototype, 'getBoundingClientRect').mockImplementation(
    function getRowRect(this: HTMLTableRowElement): DOMRect {
      const rowIndex = Number(this.getAttribute('aria-rowindex'));

      return DOMRect.fromRect({ height: rowIndex ? getRowHeight(rowIndex) : 0 });
    },
  );
};

const scrollRowsTo = (instance: GridInstance, position: number): void => {
  const dataController = instance.getController('data') as DataController
  & VirtualScrollingDataControllerExtension;

  dataController.setViewportPosition(position);
  jest.runAllTimers();
};

const resizeColumnRepeatedly = (instance: GridInstance): void => {
  Array.from({ length: RESIZE_UPDATE_COUNT }).forEach(() => {
    instance.updateDimensions();
    jest.runAllTimers();
  });
};

const getVisibleRowKeys = (instance: GridInstance): number[] => instance
  .getVisibleRows()
  .map(({ key }) => Number(key));

describe('VirtualScrolling rows view', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('when the data becomes empty and repaintChangesOnly is enabled (T1338951)', () => {
    it.each(SCROLLING_CASES)('should remove virtual rows after the data source is replaced with an empty array ($caseName)', async ({ scrolling }) => {
      const { instance } = await createDataGrid({
        dataSource: ROWS,
        columns: ['id', 'name'],
        height: 400,
        repaintChangesOnly: true,
        scrolling,
      });

      expect(getVirtualRowCount()).toBeGreaterThan(0);

      instance.option('dataSource', []);
      jest.runAllTimers();

      expect(getVirtualRowCount()).toBe(0);
    });

    it.each(SCROLLING_CASES)('should remove virtual rows after all rows are removed with push ($caseName)', async ({ scrolling }) => {
      const { instance } = await createDataGrid({
        dataSource: {
          store: { type: 'array', data: ROWS.map((row) => ({ ...row })), key: 'id' },
          reshapeOnPush: true,
        },
        columns: ['id', 'name'],
        height: 400,
        repaintChangesOnly: true,
        scrolling,
      });

      expect(getVirtualRowCount()).toBeGreaterThan(0);

      instance.getDataSource().store().push(ROWS.map(({ id }) => ({ type: 'remove', key: id })));
      jest.runAllTimers();

      expect(getVirtualRowCount()).toBe(0);
    });
  });

  describe.each(WIDGET_CASES)('when a column is resized with wordWrapEnabled in $widgetName (T1339659)', ({ createWidget, afterWidgetTest, scrollingCases }) => {
    beforeEach(mockLayout);

    afterEach(() => {
      afterWidgetTest();
      jest.restoreAllMocks();
    });

    it.each(scrollingCases)('should keep the visible rows and not re-render ($caseName)', async ({ scrolling }) => {
      const contentReady = jest.fn();
      const { instance } = await createWidget({
        dataSource: WORD_WRAP_ROWS,
        columns: ['id', 'name'],
        height: 400,
        wordWrapEnabled: true,
        allowColumnResizing: true,
        paging: { pageSize: WORD_WRAP_ROWS.length },
        scrolling,
        onContentReady: contentReady,
      });
      scrollRowsTo(instance, SCROLL_TOP);
      const visibleRowKeys = getVisibleRowKeys(instance);
      contentReady.mockClear();
      jest.spyOn(instance.getController('columnsResizer'), 'isResizing').mockReturnValue(true);

      resizeColumnRepeatedly(instance);

      expect(getVisibleRowKeys(instance)).toEqual(visibleRowKeys);
      expect(contentReady).not.toHaveBeenCalled();
    });

    it.each(ROW_HEIGHT_UPDATING_SCROLLING_CASES)('should update the row height estimate ($caseName)', async ({ scrolling }) => {
      const { instance } = await createWidget({
        dataSource: WORD_WRAP_ROWS.slice(0, LAST_SHORT_ROW_INDEX),
        columns: ['id', 'name'],
        height: 400,
        wordWrapEnabled: true,
        allowColumnResizing: true,
        scrolling,
      });
      const rowsView = instance.getView('rowsView');
      jest.spyOn(instance.getController('columnsResizer'), 'isResizing').mockReturnValue(true);
      areRowsWrapped = true;

      resizeColumnRepeatedly(instance);

      expect(rowsView._rowHeight).toBe(WRAPPED_SHORT_ROW_HEIGHT);
    });
  });
});
