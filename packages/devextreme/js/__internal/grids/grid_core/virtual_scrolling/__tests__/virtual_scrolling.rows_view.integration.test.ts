import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';

const ROWS = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, name: `Name ${index + 1}` }));

const SCROLLING_CASES: { caseName: string; scrolling: DataGridProperties['scrolling'] }[] = [
  { caseName: 'virtual scrolling', scrolling: { mode: 'virtual' } },
  { caseName: 'infinite scrolling', scrolling: { mode: 'infinite' } },
  { caseName: 'virtual row rendering with standard scrolling', scrolling: { mode: 'standard', rowRenderingMode: 'virtual' } },
];

const getVirtualRowCount = (): number => document
  .querySelectorAll('.dx-datagrid-rowsview .dx-virtual-row')
  .length;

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
});
