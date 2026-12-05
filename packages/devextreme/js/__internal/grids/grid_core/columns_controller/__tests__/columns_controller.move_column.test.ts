import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';

import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';

describe('moveColumn', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  const getColumnsController = async (
    columns: DataGridProperties['columns'],
  ): Promise<ColumnsController> => {
    const { instance } = await createDataGrid({ dataSource: [], columns });

    return instance.getController('columns');
  };

  const getGroupIndexes = (columnsController: ColumnsController): (number | undefined)[] => {
    const columns: Column[] = columnsController.getColumns();

    return columns.map(({ groupIndex }) => groupIndex);
  };

  const moveToGroupPanel = (
    columnsController: ColumnsController,
    dataField: string,
    groupPanelIndex: number,
  ): void => {
    const visibleIndex = columnsController.getVisibleColumns()
      .findIndex((column) => column.dataField === dataField);

    columnsController.moveColumn(visibleIndex, groupPanelIndex, 'headers', 'group');
  };

  describe('when moving a column to the group panel', () => {
    const groupedColumns = [{ dataField: 'a', groupIndex: 0 }, { dataField: 'b', groupIndex: 1 }, 'c'];

    it.each([
      [0, [1, 2, 0]],
      [1, [0, 2, 1]],
    ])('should shift the group columns from the group panel index %s', async (groupPanelIndex, expected) => {
      const columnsController = await getColumnsController(groupedColumns);

      moveToGroupPanel(columnsController, 'c', groupPanelIndex);

      expect(getGroupIndexes(columnsController)).toEqual(expected);
    });

    it('should group by the column after the last group column without shifting the others', async () => {
      const columnsController = await getColumnsController(groupedColumns);

      moveToGroupPanel(columnsController, 'c', 2);

      expect(getGroupIndexes(columnsController)).toEqual([0, 1, 2]);
    });

    it('should group by the column first when the grid has no group columns', async () => {
      const columnsController = await getColumnsController(['a', 'b']);

      moveToGroupPanel(columnsController, 'b', 0);

      expect(getGroupIndexes(columnsController)).toEqual([undefined, 0]);
    });
  });
});
