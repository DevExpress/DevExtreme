import type { ColumnHeadersView } from '@ts/grids/grid_core/column_headers/column_headers';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

export const columnChooserColumnHeadersViewExtender = (
  Base: ModuleType<ColumnHeadersView>,
): ModuleType<ColumnHeadersView> => class ColumnChooserColumnHeadersViewExtender extends Base {
  public allowDragging(column: Column): boolean | undefined {
    const isDragMode = !this._columnChooserView.isSelectMode();
    const isColumnChooserVisible = this._columnChooserView.isColumnChooserVisible();

    return (isDragMode && isColumnChooserVisible && !!column.allowHiding)
      || super.allowDragging(column);
  }
};
