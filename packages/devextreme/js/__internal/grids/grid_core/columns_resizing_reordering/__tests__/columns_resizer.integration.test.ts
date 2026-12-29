import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';

import type { DataGridInstance } from '../../__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';
import type { Column } from '../../columns_controller/types';
import type { ColumnWidthRange } from '../types';

const SEPARATOR_WIDTH = 5;

const mockCellWidth = ($cell: dxElementWrapper, width: number): void => {
  const element = $cell.get<HTMLElement>(0);

  element.getBoundingClientRect = (): DOMRect => ({ width } as DOMRect);
};

const createGrid = async (options: DataGridProperties): Promise<DataGridInstance> => {
  const { instance } = await createDataGrid({
    dataSource: [{
      id: 1, a: 'a', b: 'b', c: 'c',
    }],
    columns: ['a', 'b', 'c'],
    allowColumnResizing: true,
    ...options,
  });

  return instance;
};

const getColumn = (instance: DataGridInstance, name: string): Column => {
  const column = instance.getController('columns').columnOption(name);

  if (!column) {
    throw new Error(`Column "${name}" not found`);
  }

  return column;
};

const canResizeColumn = async (
  options: DataGridProperties,
  name: string,
): Promise<boolean> => {
  const instance = await createGrid(options);

  return instance.getController('columnsResizer').canResizeColumn(getColumn(instance, name));
};

const getColumnWidthRange = async (
  options: DataGridProperties,
  name: string,
): Promise<ColumnWidthRange> => {
  const instance = await createGrid(options);

  return instance.getController('columnsResizer').getColumnWidthRange(getColumn(instance, name));
};

describe('ColumnsResizer', () => {
  beforeEach(beforeTest);

  afterEach(() => {
    afterTest();
    jest.restoreAllMocks();
  });

  describe('canResizeColumn', () => {
    describe('when columnResizingMode is nextColumn', () => {
      it('should return true for a column followed by a resizable column', async () => {
        const result = await canResizeColumn({ columnResizingMode: 'nextColumn' }, 'a');

        expect(result).toBe(true);
      });

      it('should return false for the last visible column', async () => {
        const result = await canResizeColumn({ columnResizingMode: 'nextColumn' }, 'c');

        expect(result).toBe(false);
      });

      it('should return false when the next column is not resizable', async () => {
        const result = await canResizeColumn({
          columnResizingMode: 'nextColumn',
          columns: ['a', { dataField: 'b', allowResizing: false }, 'c'],
        }, 'a');

        expect(result).toBe(false);
      });

      describe('with columns hidden by adaptivity', () => {
        const adaptiveOptions: DataGridProperties = {
          columnResizingMode: 'nextColumn',
          width: 150,
          columnWidth: 60,
          columnHidingEnabled: true,
          columns: ['a', { dataField: 'b', hidingPriority: 0 }, 'c'],
        };

        beforeEach(() => {
          jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
        });

        it('should return false for a column hidden by adaptivity', async () => {
          const result = await canResizeColumn(adaptiveOptions, 'b');

          expect(result).toBe(false);
        });

        it('should return true when a resizable column follows the columns hidden by adaptivity', async () => {
          const result = await canResizeColumn(adaptiveOptions, 'a');

          expect(result).toBe(true);
        });

        it('should return false when only columns hidden by adaptivity follow the column', async () => {
          const result = await canResizeColumn({
            ...adaptiveOptions,
            columns: ['a', 'c', { dataField: 'b', hidingPriority: 0 }],
          }, 'c');

          expect(result).toBe(false);
        });
      });
    });

    describe('when columnResizingMode is widget', () => {
      it('should return true for the last visible column', async () => {
        const result = await canResizeColumn({ columnResizingMode: 'widget' }, 'c');

        expect(result).toBe(true);
      });

      it('should return true when the next column is not resizable', async () => {
        const result = await canResizeColumn({
          columnResizingMode: 'widget',
          columns: ['a', { dataField: 'b', allowResizing: false }, 'c'],
        }, 'a');

        expect(result).toBe(true);
      });

      it('should return false when only columns hidden by adaptivity follow the column', async () => {
        jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);

        const result = await canResizeColumn({
          columnResizingMode: 'widget',
          allowColumnResizing: false,
          width: 150,
          columnWidth: 60,
          columnHidingEnabled: true,
          columns: [
            { dataField: 'a', allowResizing: true },
            { dataField: 'c', allowResizing: true },
            { dataField: 'b', allowResizing: true, hidingPriority: 0 },
          ],
        }, 'c');

        expect(result).toBe(false);
      });
    });

    describe.each(['nextColumn', 'widget'] as const)('when columnResizingMode is %s', (columnResizingMode) => {
      it('should return false for a column with allowResizing disabled', async () => {
        const result = await canResizeColumn({
          columnResizingMode,
          columns: [{ dataField: 'a', allowResizing: false }, 'b', 'c'],
        }, 'a');

        expect(result).toBe(false);
      });

      it('should return false for a band column', async () => {
        const result = await canResizeColumn({
          columnResizingMode,
          columns: [{ name: 'band', columns: ['a', 'b'] }, 'c'],
        }, 'band');

        expect(result).toBe(false);
      });

      it('should return false for a hidden column', async () => {
        const result = await canResizeColumn({
          columnResizingMode,
          columns: [{ dataField: 'a', visible: false }, 'b', 'c'],
        }, 'a');

        expect(result).toBe(false);
      });

      it('should return false for the expand column', async () => {
        const instance = await createGrid({
          columnResizingMode,
          masterDetail: { enabled: true },
        });
        const [expandColumn] = instance.getController('columns').getVisibleColumns();

        const result = instance.getController('columnsResizer').canResizeColumn(expandColumn);

        expect(expandColumn.command).toBe('expand');
        expect(result).toBe(false);
      });

      it('should return true for a column followed by a sticky column', async () => {
        const result = await canResizeColumn({
          columnResizingMode,
          columns: ['a', { dataField: 'b', fixed: true, fixedPosition: 'sticky' }, 'c'],
        }, 'a');

        expect(result).toBe(true);
      });

      it('should return false when column headers are hidden', async () => {
        const result = await canResizeColumn({
          columnResizingMode,
          showColumnHeaders: false,
        }, 'a');

        expect(result).toBe(false);
      });

      it('should return true when resizing is enabled for columns after initialization', async () => {
        const instance = await createGrid({
          allowColumnResizing: false,
          columnResizingMode,
        });
        instance.columnOption('a', 'allowResizing', true);
        instance.columnOption('b', 'allowResizing', true);

        const result = instance.getController('columnsResizer').canResizeColumn(getColumn(instance, 'a'));

        expect(result).toBe(true);
      });
    });
  });

  describe('getColumnWidthRange', () => {
    it('should return the column minWidth as the minimum', async () => {
      const range = await getColumnWidthRange({
        columnResizingMode: 'widget',
        columns: [{ dataField: 'a', minWidth: 50 }, 'b', 'c'],
      }, 'a');

      expect(range).toEqual({ min: 50 });
    });

    it('should return the columnMinWidth option as the minimum', async () => {
      const range = await getColumnWidthRange({
        columnResizingMode: 'widget',
        columnMinWidth: 40,
      }, 'a');

      expect(range).toEqual({ min: 40 });
    });

    it('should return the separator width as the minimum when the column has no minWidth', async () => {
      const instance = await createGrid({ columnResizingMode: 'widget' });
      jest.spyOn(instance.getView('columnsSeparatorView'), 'width').mockReturnValue(SEPARATOR_WIDTH);

      const range = instance.getController('columnsResizer').getColumnWidthRange(getColumn(instance, 'a'));

      expect(range).toEqual({ min: SEPARATOR_WIDTH });
    });

    it('should return the maximum that keeps the next column at its minWidth in nextColumn mode', async () => {
      const instance = await createGrid({
        columns: [{ dataField: 'a', minWidth: 50 }, { dataField: 'b', minWidth: 30 }, 'c'],
        columnResizingMode: 'nextColumn',
      });
      const $cells = $(instance.getView('columnHeadersView').getColumnElements());
      mockCellWidth($cells.eq(0), 200.4);
      mockCellWidth($cells.eq(1), 150.3);

      const range = instance.getController('columnsResizer').getColumnWidthRange(getColumn(instance, 'a'));

      expect(range).toEqual({ min: 50, max: 320 });
    });

    it('should return no maximum for the last visible column in nextColumn mode', async () => {
      const range = await getColumnWidthRange({ columnResizingMode: 'nextColumn' }, 'c');

      expect(range.max).toBeUndefined();
    });

    it('should return no maximum in widget mode', async () => {
      const range = await getColumnWidthRange({ columnResizingMode: 'widget' }, 'a');

      expect(range.max).toBeUndefined();
    });
  });
});
