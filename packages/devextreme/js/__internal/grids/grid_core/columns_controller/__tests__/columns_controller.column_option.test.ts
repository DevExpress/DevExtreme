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

    it('should notify about an option change of an AI column', async () => {
      const { columnsController } = await createGrid({
        columns: [{
          type: 'ai',
          name: 'ai',
          caption: 'AI',
          ai: {
            aiIntegration: new AIIntegration({
              sendRequest: (): SendRequestResult => ({ promise: Promise.resolve('{}'), abort: (): void => {} }),
            }),
          },
        }],
      });
      const [column] = columnsController.getColumns();
      const aiColumnOptionChanged = jest.fn();
      columnsController.aiColumnOptionChanged.add(aiColumnOptionChanged);

      columnsController.columnOption(0, 'caption', 'New');

      expect(aiColumnOptionChanged).toHaveBeenCalledWith(column, 'caption', 'New');
    });

    it('should not notify about an option change of a regular column', async () => {
      const { columnsController } = await createGrid({ columns: [{ dataField: 'a' }] });
      const aiColumnOptionChanged = jest.fn();
      columnsController.aiColumnOptionChanged.add(aiColumnOptionChanged);

      columnsController.columnOption(0, 'caption', 'New');

      expect(aiColumnOptionChanged).not.toHaveBeenCalled();
    });
  });
});
