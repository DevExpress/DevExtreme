import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { ColumnIndex, DropLocationNames } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

export const columnChooserColumnsControllerExtender = (
  Base: ModuleType<ColumnsController>,
): ModuleType<ColumnsController> => class ColumnChooserColumnsControllerExtender extends Base {
  public allowMoveColumn(
    fromVisibleIndex: ColumnIndex,
    toVisibleIndex: ColumnIndex,
    sourceLocation: DropLocationNames,
    targetLocation: DropLocationNames,
  ): boolean | undefined {
    const isSelectMode = this.option('columnChooser.mode') === 'select';
    const isMoveColumnDisallowed = isSelectMode && targetLocation === 'columnChooser';

    return isMoveColumnDisallowed
      ? false
      : super.allowMoveColumn(fromVisibleIndex, toVisibleIndex, sourceLocation, targetLocation);
  }
};
