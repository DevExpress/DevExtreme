import messageLocalization from '@js/common/core/localization/message';
import type { ColumnHeadersView } from '@ts/grids/grid_core/column_headers/column_headers';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';
import type { ContextMenuItemsOptions, GridContextMenuItem } from '@ts/grids/grid_core/views/types';

import type { ColumnWidthPopupView } from '../column_width_popup_view';
import type { ColumnsResizerViewController } from '../columns_resizing_reordering';
import { COLUMN_WIDTH_MENU_ITEM_NAME } from '../const';

export const columnsResizingReorderingColumnHeadersViewExtender = (
  Base: ModuleType<ColumnHeadersView>,
): ModuleType<ColumnHeadersView> => class ColumnsResizingReorderingColumnHeadersViewExtender
  extends Base {
  private columnsResizerController!: ColumnsResizerViewController;

  private columnWidthPopupView!: ColumnWidthPopupView;

  public init(): void {
    super.init();

    this.columnsResizerController = this.getController('columnsResizer');
    this.columnWidthPopupView = this.getView('columnWidthPopupView');
  }

  private showColumnWidthPopup(column: Column): void {
    const visibleIndex = this._columnsController.getVisibleIndex(column.index);

    if (visibleIndex >= 0) {
      this.columnWidthPopupView.show(this.getHeaderElement(visibleIndex));
    }
  }

  private getColumnWidthContextMenuItem(column: Column): GridContextMenuItem {
    return {
      name: COLUMN_WIDTH_MENU_ITEM_NAME,
      text: messageLocalization.format('dxDataGrid-columnWidthMenuItem'),
      beginGroup: !this.isColumnReorderingEnabled(column),
      disabled: !this.columnsResizerController.canResizeColumn(column),
      icon: 'none',
      onItemClick: (): void => {
        this.showColumnWidthPopup(column);
      },
    };
  }

  public getContextMenuItems(
    options: ContextMenuItemsOptions,
  ): GridContextMenuItem[] | undefined {
    const items = super.getContextMenuItems(options);
    const { column, row } = options;

    if (row?.rowType !== 'header' || !column?.allowResizing || column.isBand) {
      return items;
    }

    return [...(items ?? []), this.getColumnWidthContextMenuItem(column)];
  }
};
