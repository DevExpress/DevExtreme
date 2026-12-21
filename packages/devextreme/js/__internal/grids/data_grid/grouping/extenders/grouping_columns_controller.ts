import { normalizeIndexes } from '@js/core/utils/array';
import { isDefined } from '@js/core/utils/type';
import gridCore from '@ts/grids/data_grid/core';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import { GROUP_LOCATION } from '@ts/grids/grid_core/columns_controller/const';
import type { Column, MoveColumnParams } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

export const groupingColumnsControllerExtender = (
  Base: ModuleType<ColumnsController>,
): ModuleType<ColumnsController> => class GroupingColumnsControllerExtender extends Base {
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  protected override _getExpandColumnOptions() {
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

  protected override getMoveColumnOptions(params: MoveColumnParams): Partial<Column> {
    const {
      column, toIndex, sourceLocation, targetLocation,
    } = params;
    const isFromGroupPanel = sourceLocation === GROUP_LOCATION && isDefined(column.groupIndex);

    if (targetLocation !== GROUP_LOCATION) {
      const options = super.getMoveColumnOptions(params);

      return isFromGroupPanel ? { groupIndex: undefined, ...options } : options;
    }

    let targetGroupIndex = toIndex >= 0 ? this._columns[toIndex].groupIndex : -1;
    const prevGroupIndex = isFromGroupPanel ? column.groupIndex : undefined;

    if (isDefined(prevGroupIndex)) {
      if (isDefined(targetGroupIndex) && targetGroupIndex > prevGroupIndex) {
        targetGroupIndex -= 1;
      }
      delete column.groupIndex;
      this.updateColumnGroupIndexes();
    }

    const groupIndex = this.reserveGroupIndex(targetGroupIndex);
    column.groupIndex = prevGroupIndex;

    return { groupIndex };
  }

  private reserveGroupIndex(groupIndex: number | undefined): number {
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
