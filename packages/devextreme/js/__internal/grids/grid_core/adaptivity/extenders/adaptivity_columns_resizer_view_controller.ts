import type { dxElementWrapper } from '@js/core/renderer';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type {
  ColumnsResizerViewController,
} from '@ts/grids/grid_core/columns_resizing_reordering/columns_resizing_reordering';
import type { ColumnPointProps, ModuleType } from '@ts/grids/grid_core/types';

import { hasHiddenWidth } from '../utils';

export const adaptivityColumnsResizerViewControllerExtender = (
  Base: ModuleType<ColumnsResizerViewController>,
): ModuleType<ColumnsResizerViewController> => class AdaptivityColumnsResizerViewControllerExtender
  extends Base {
  public canResizeColumn(column: Column): boolean {
    if (!super.canResizeColumn(column)) {
      return false;
    }

    const visibleColumns = this._columnsController.getVisibleColumns();
    const columnIndex = this._columnsController.getVisibleIndexByColumn(column);

    return !hasHiddenWidth(visibleColumns[columnIndex])
      && !this.hasHiddenColumnsOnly(columnIndex, visibleColumns);
  }

  protected _pointCreated(
    point: ColumnPointProps,
    columns: Column[],
    cells?: dxElementWrapper,
  ): boolean {
    const result = super._pointCreated(point, columns, cells);

    return result
      || hasHiddenWidth(columns[point.columnIndex])
      || this.hasHiddenColumnsOnly(point.columnIndex, columns);
  }

  private hasHiddenColumnsOnly(columnIndex: number, columns: Column[]): boolean {
    const nextColumnIndex = this._getNextColumnIndex(columnIndex);
    const nextColumn: Column | undefined = columns[nextColumnIndex];

    return nextColumnIndex !== columnIndex + 1 && Boolean(nextColumn?.command);
  }

  protected _getNextColumnIndex(currentColumnIndex: number): number {
    const visibleColumns = this._columnsController.getVisibleColumns();
    let index = super._getNextColumnIndex(currentColumnIndex);

    while (hasHiddenWidth(visibleColumns[index])) {
      index += 1;
    }

    return index;
  }
};
