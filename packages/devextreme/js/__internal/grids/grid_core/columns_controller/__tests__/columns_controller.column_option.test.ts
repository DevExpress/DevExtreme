import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Response as SendRequestResult } from '@js/common/ai-integration';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import errors from '@js/ui/widget/ui.errors';
import { AIIntegration } from '@ts/core/ai_integration/core/ai_integration';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';

import type { DataGridInstance } from '../../__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';

describe('columnOption', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  interface Grid {
    instance: DataGridInstance;
    columnsController: ColumnsController;
    columnsChanged: jest.Mock;
    optionChanged: jest.Mock;
  }

  const createGrid = async (options: DataGridProperties): Promise<Grid> => {
    const { instance } = await createDataGrid({ dataSource: [], ...options });
    const columnsController = instance.getController('columns');
    const columnsChanged = jest.fn();
    const optionChanged = jest.fn();

    columnsController.columnsChanged.add(columnsChanged);
    instance.on('optionChanged', ({ fullName, value, previousValue }) => {
      optionChanged({ fullName, value, previousValue });
    });

    return {
      instance, columnsController, columnsChanged, optionChanged,
    };
  };

  describe('when reading an option', () => {
    it('should return the option value', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', caption: 'A' }] });

      expect(columnsController.columnOption(0, 'caption')).toBe('A');
    });

    it('should return a nested option value', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', format: { type: 'fixedPoint' } }] });

      expect(columnsController.columnOption(0, 'format.type')).toBe('fixedPoint');
    });

    it('should return a function option as is', async () => {
      const customizeText = jest.fn(() => 'text');
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', customizeText }] });

      expect(columnsController.columnOption(0, 'customizeText')).toBe(customizeText);
      expect(customizeText).not.toHaveBeenCalled();
    });
  });

  describe('when writing an option', () => {
    it('should set the option', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', caption: 'A' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'caption', 'New');

      expect(column.caption).toBe('New');
    });

    it('should set the option to an explicit undefined', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', caption: 'A' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'caption', undefined);

      expect(column.caption).toBeUndefined();
    });

    it('should replace a function option instead of calling it', async () => {
      const oldCustomizeText = jest.fn(() => 'old');
      const newCustomizeText = (): string => 'new';
      const { columnsController } = await createGrid({
        columns: [{ dataField: 'a', customizeText: oldCustomizeText }],
      });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'customizeText', newCustomizeText);

      expect(column.customizeText).toBe(newCustomizeText);
      expect(oldCustomizeText).not.toHaveBeenCalled();
    });

    it('should do nothing when the new value is deeply equal to the old one', async () => {
      const { columnsController, columnsChanged, optionChanged } = await createGrid({
        columns: [{ dataField: 'a', format: { type: 'fixedPoint' } }],
      });

      columnsController.columnOption(0, 'format', { type: 'fixedPoint' });

      expect(columnsChanged).not.toHaveBeenCalled();
      expect(optionChanged).not.toHaveBeenCalled();
    });

    it.each([
      ['groupIndex', 'grouping', 0],
      ['calculateGroupValue', 'grouping', 'b'],
      ['sortOrder', 'sorting', 'asc'],
      ['calculateSortValue', 'sorting', 'b'],
      ['caption', 'columns', 'New'],
    ])('should record a %s change as a %s change', async (optionName, changeType, value) => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, optionName, value);

      expect(columnsChanged).toHaveBeenCalledTimes(1);
      expect(columnsChanged).toHaveBeenCalledWith({
        changeTypes: { [changeType]: true, length: 1 },
        optionNames: { [optionName]: true, length: 1 },
        columnIndex: 0,
        optionChanges: [expect.objectContaining({ columnIndex: 0, optionName, value })],
      });
    });

    it('should record a sortIndex change as a sorting change', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [{ dataField: 'a', sortOrder: 'asc' }],
      });

      columnsController.columnOption(0, 'sortIndex', 1);

      expect(columnsChanged).toHaveBeenCalledWith({
        changeTypes: { sorting: true, length: 1 },
        optionNames: { sortIndex: true, length: 1 },
        columnIndex: 0,
        optionChanges: [expect.objectContaining({ columnIndex: 0, optionName: 'sortIndex' })],
      });
    });

    it('should record the column index from before the change', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, 'index', 5);

      expect(columnsChanged).toHaveBeenCalledWith(expect.objectContaining({ columnIndex: 0 }));
    });

    it('should keep the sort order of a column that becomes grouped', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', sortOrder: 'desc' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'groupIndex', 0);

      expect(column.lastSortOrder).toBe('desc');
    });

    it('should keep the sort order when another option changes', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a', sortOrder: 'asc' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'caption', 'New');

      expect(column.sortOrder).toBe('asc');
    });

    it('should normalize an index option and report the normalized value', async () => {
      const { columnsController, optionChanged } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b' }],
      });
      const [, column] = columnsController.getColumns();

      columnsController.columnOption(1, 'visibleIndex', 10);

      expect(column.visibleIndex).toBe(1);
      expect(optionChanged).toHaveBeenCalledWith(expect.objectContaining({
        fullName: 'columns[1].visibleIndex',
        value: 1,
      }));
    });

    it('should check the columns when name changes', async () => {
      const log = jest.spyOn(errors, 'log').mockImplementation(jest.fn());
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a' }, { dataField: 'b' }] });
      log.mockClear();

      columnsController.columnOption(1, 'name', 'a');

      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('E1059', '"a"');
    });

    it('should check the columns when allowEditing changes', async () => {
      const log = jest.spyOn(errors, 'log').mockImplementation(jest.fn());
      const { columnsController } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b', name: 'a' }],
      });
      log.mockClear();

      columnsController.columnOption(0, 'allowEditing', false);

      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('E1059', '"a"');
    });

    it('should not check the columns when another option changes', async () => {
      const log = jest.spyOn(errors, 'log').mockImplementation(jest.fn());
      const { columnsController } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b', name: 'a' }],
      });
      log.mockClear();

      columnsController.columnOption(0, 'caption', 'New');

      expect(log).not.toHaveBeenCalled();
    });

    it('should fire optionChanged with the full option path', async () => {
      const { columnsController, optionChanged } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b', caption: 'B' }],
      });

      columnsController.columnOption(1, 'caption', 'New');

      expect(optionChanged).toHaveBeenCalledWith(expect.objectContaining({
        fullName: 'columns[1].caption',
        value: 'New',
        previousValue: 'B',
      }));
    });

    it('should not fire optionChanged for a command column', async () => {
      const { columnsController, optionChanged } = await createGrid({
        columns: [{ dataField: 'a' }],
        selection: { mode: 'multiple', showCheckBoxesMode: 'always' },
      });

      columnsController.columnOption('type:selection', 'caption', 'New');

      expect(columnsController.columnOption('type:selection', 'caption')).toBe('New');
      expect(optionChanged).not.toHaveBeenCalled();
    });

    it('should write the option to the columns option', async () => {
      const { instance, columnsController } = await createGrid({ columns: [{ dataField: 'a', caption: 'A' }] });

      columnsController.columnOption(0, 'caption', 'New');

      expect(instance.option('columns')).toEqual([{ dataField: 'a', caption: 'New', name: 'a' }]);
    });

    it('should not write to the columns option item of another column', async () => {
      const { instance, columnsController } = await createGrid({
        columns: [{ dataField: 'a', caption: 'A' }],
        customizeColumns: (columns) => {
          columns.unshift({ dataField: 'b' });
        },
      });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'caption', 'New');

      expect(column.dataField).toBe('b');
      expect(instance.option('columns')).toEqual([{ dataField: 'a', caption: 'A', name: 'a' }]);
    });

    it('should replace a string column in the columns option with an object', async () => {
      const { instance, columnsController } = await createGrid({ columns: ['a'] });

      columnsController.columnOption(0, 'caption', 'New');

      expect(instance.option('columns')).toEqual([{ dataField: 'a', caption: 'New' }]);
    });

    it.each([
      ['width', 100],
      ['visibleWidth', 50],
    ])('should not write %s to the columns option', async (optionName, value) => {
      const { instance, columnsController } = await createGrid({ columns: [{ dataField: 'a' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, optionName, value);

      expect(column[optionName]).toBe(value);
      expect(instance.option('columns')).toEqual([{ dataField: 'a', name: 'a' }]);
    });

    it('should neither record changes nor write the columns option when notFireEvent is true', async () => {
      const {
        instance, columnsController, columnsChanged, optionChanged,
      } = await createGrid({ columns: [{ dataField: 'a', caption: 'A' }] });

      columnsController.columnOption(0, 'caption', 'New', true);

      expect(columnsChanged).not.toHaveBeenCalled();
      expect(instance.option('columns')).toEqual([{ dataField: 'a', caption: 'A', name: 'a' }]);
      expect(optionChanged).toHaveBeenCalledWith(expect.objectContaining({ fullName: 'columns[0].caption' }));
    });

    it('should reset the columns cache when notFireEvent is true', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a' }, { dataField: 'b' }] });

      columnsController.getVisibleColumns();
      columnsController.columnOption(1, 'visible', false, true);

      expect(columnsController.getVisibleColumns()).toEqual([expect.objectContaining({ dataField: 'a' })]);
    });

    it('should not record a change from undefined to null', async () => {
      const { columnsController, columnsChanged, optionChanged } = await createGrid({ columns: [{ dataField: 'a' }] });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'filterValue', null);

      expect(column.filterValue).toBeNull();
      expect(columnsChanged).not.toHaveBeenCalled();
      expect(optionChanged).toHaveBeenCalledWith(expect.objectContaining({ fullName: 'columns[0].filterValue' }));
    });

    it('should record a change from undefined to null when notFireEvent is false', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, 'filterValue', null, false);

      expect(columnsChanged).toHaveBeenCalledTimes(1);
    });

    it('should record a change from undefined to null of a buffered option', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, 'bufferedFilterValue', null);

      expect(columnsChanged).toHaveBeenCalledTimes(1);
    });
  });

  describe('optionChanges', () => {
    const aiIntegration = new AIIntegration({
      sendRequest: (): SendRequestResult => ({ promise: Promise.resolve('{}'), abort: (): void => {} }),
    });

    it('should keep the full path of a nested option', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [{
          type: 'ai', name: 'ai', ai: { aiIntegration, prompt: 'Old' },
        }],
      });
      const [column] = columnsController.getColumns();

      columnsController.columnOption(0, 'ai.prompt', 'New');

      expect(columnsChanged).toHaveBeenCalledWith(expect.objectContaining({
        optionNames: { ai: true, length: 1 },
        optionChanges: [{
          column, columnIndex: 0, optionName: 'ai.prompt', value: 'New', prevValue: 'Old',
        }],
      }));
    });

    it('should record changes of different columns in one update', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b' }],
      });

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'A1');
      columnsController.columnOption(1, 'caption', 'B1');
      columnsController.endUpdate();

      expect(columnsChanged).toHaveBeenCalledTimes(1);
      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [
          { columnIndex: 0, optionName: 'caption', value: 'A1' },
          { columnIndex: 1, optionName: 'caption', value: 'B1' },
        ],
      });
    });

    it('should merge repeated changes of an option in one update', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b' }],
      });

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'A1');
      columnsController.columnOption(1, 'width', 100);
      columnsController.columnOption(0, 'caption', 'A2');
      columnsController.endUpdate();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [
          {
            columnIndex: 0, optionName: 'caption', prevValue: 'A', value: 'A2',
          },
          { columnIndex: 1, optionName: 'width', value: 100 },
        ],
      });
    });

    it('should merge changes of a column recreated in one update', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'A1');
      columnsController.setUserState(columnsController.getUserState());
      columnsController.columnOption(0, 'caption', 'A2');
      columnsController.endUpdate();

      const [column] = columnsController.getColumns();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [{
          column, optionName: 'caption', prevValue: 'A', value: 'A2',
        }],
      });
    });

    it('should not merge changes of different columns with the same dataField', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [
          { dataField: 'a', caption: 'A1' },
          { dataField: 'a', caption: 'A2' },
        ],
      });
      const [firstColumn, secondColumn] = columnsController.getColumns();

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'X');
      columnsController.columnOption(1, 'caption', 'Y');
      columnsController.endUpdate();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [
          {
            column: firstColumn, columnIndex: 0, optionName: 'caption', prevValue: 'A1', value: 'X',
          },
          {
            column: secondColumn, columnIndex: 1, optionName: 'caption', prevValue: 'A2', value: 'Y',
          },
        ],
      });
    });

    it('should not merge changes of different columns that share an index after a column is deleted', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [
          { dataField: 'n' },
          { dataField: 'a', caption: 'A' },
          { dataField: 'b', caption: 'B' },
        ],
      });
      const [, columnA, columnB] = columnsController.getColumns();

      columnsController.beginUpdate();
      columnsController.columnOption('a', 'caption', 'A1');
      columnsController.deleteColumn('n');
      columnsController.columnOption('b', 'caption', 'B1');
      columnsController.endUpdate();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [
          {
            column: columnA, columnIndex: 1, optionName: 'caption', prevValue: 'A', value: 'A1',
          },
          {
            column: columnB, columnIndex: 1, optionName: 'caption', prevValue: 'B', value: 'B1',
          },
        ],
      });
    });

    it('should not merge changes of different columns without a name that share an index after a column is deleted', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [
          { caption: 'N', calculateCellValue: (): number => 1 },
          { caption: 'M', calculateCellValue: (): number => 2 },
        ],
      });

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'N1');
      columnsController.deleteColumn(0);
      columnsController.columnOption(0, 'caption', 'M1');
      columnsController.endUpdate();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [
          { optionName: 'caption', prevValue: 'N', value: 'N1' },
          { optionName: 'caption', prevValue: 'M', value: 'M1' },
        ],
      });
    });

    it('should send AI option changes of an update that reinitializes columns before the reinitialization', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [
          { dataField: 'a', caption: 'A' },
          {
            type: 'ai', name: 'ai', caption: 'AI', ai: { aiIntegration, mode: 'manual', prompt: 'Old' },
          },
        ],
      });
      const [, aiColumn] = columnsController.getColumns();

      columnsController.beginUpdate();
      columnsController.columnOption('ai', 'ai.prompt', 'New');
      columnsController.columnOption('ai', 'caption', 'AI1');
      columnsController.columnOption('a', 'caption', 'A1');
      columnsController.columnOption('a', 'dataType', 'number');
      columnsController.endUpdate();

      expect(columnsChanged).toHaveBeenCalledTimes(2);
      expect(columnsChanged.mock.calls[0][0]).toEqual({
        changeTypes: { columns: true, length: 1 },
        optionNames: { ai: true, length: 1 },
        optionChanges: [{
          column: aiColumn, columnIndex: 1, optionName: 'ai.prompt', prevValue: 'Old', value: 'New',
        }],
        isReinitPending: true,
      });
      expect(columnsChanged.mock.calls[1][0]).toMatchObject({ optionNames: { all: true } });
      expect(columnsChanged.mock.calls[1][0]).not.toHaveProperty('isReinitPending');
    });

    it('should not send changes separately when an update that reinitializes columns has no AI option changes', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [
          { dataField: 'a', caption: 'A' },
          {
            type: 'ai', name: 'ai', caption: 'AI', ai: { aiIntegration, mode: 'manual', prompt: 'Old' },
          },
        ],
      });

      columnsController.beginUpdate();
      columnsController.columnOption('ai', 'caption', 'AI1');
      columnsController.columnOption('a', 'dataType', 'number');
      columnsController.endUpdate();

      expect(columnsChanged).toHaveBeenCalledTimes(1);
    });

    it('should record the column index from before the change', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, 'index', 5);

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [{ columnIndex: 0, optionName: 'index', value: 5 }],
      });
    });

    it('should not record a change made with notFireEvent', async () => {
      const { columnsController, columnsChanged } = await createGrid({
        columns: [{ dataField: 'a' }, { dataField: 'b' }],
      });

      columnsController.beginUpdate();
      columnsController.columnOption(0, 'caption', 'A1', true);
      columnsController.columnOption(1, 'caption', 'B1');
      columnsController.endUpdate();

      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [{ columnIndex: 1, optionName: 'caption' }],
      });
    });

    it('should start every update with new changes', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.columnOption(0, 'caption', 'A1');
      columnsController.columnOption(0, 'caption', 'A2');

      expect(columnsChanged).toHaveBeenCalledTimes(2);
      expect(columnsChanged.mock.lastCall?.[0]).toMatchObject({
        optionChanges: [{ prevValue: 'A1', value: 'A2' }],
      });
    });

    it('should not add optionChanges to a change without an option', async () => {
      const { columnsController, columnsChanged } = await createGrid({ columns: [{ dataField: 'a' }] });

      columnsController.setUserState([{ dataField: 'a', visible: false }]);

      expect(columnsChanged).toHaveBeenCalledTimes(1);
      expect(columnsChanged.mock.lastCall?.[0]).not.toHaveProperty('optionChanges');
    });
  });
});
