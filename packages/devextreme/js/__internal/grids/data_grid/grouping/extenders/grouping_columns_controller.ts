import { normalizeIndexes } from '@js/core/utils/array';
import gridCore from '@ts/grids/data_grid/core';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

export const groupingColumnsControllerExtender = (
  Base: ModuleType<ColumnsController>,
): ModuleType<ColumnsController> => class GroupingColumnsExtender extends Base {
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  protected _getExpandColumnOptions() {
    const options = super._getExpandColumnOptions();

    options.cellTemplate = gridCore.getExpandCellTemplate();

    return options;
  }

  protected override updateColumnGroupIndexes(currentColumn?: Column): void {
    normalizeIndexes(this._columns, 'groupIndex', currentColumn, (column) => {
      const { grouped } = column;

      delete column.grouped;

      return grouped;
    });
  }

  protected override reserveGroupIndex(groupIndex: number | undefined): number {
    const groupColumns = this.getGroupColumns();

    if (groupIndex !== undefined && groupIndex >= 0) {
      groupColumns.forEach((groupColumn) => {
        if (groupColumn.groupIndex >= groupIndex) {
          groupColumn.groupIndex += 1;
        }
      });

      return groupIndex;
    }

    return groupColumns.reduce(
      (nextGroupIndex, groupColumn) => Math.max(nextGroupIndex, groupColumn.groupIndex + 1),
      0,
    );
  }
};
