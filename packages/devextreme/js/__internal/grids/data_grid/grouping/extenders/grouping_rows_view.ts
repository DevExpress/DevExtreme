import $ from '@js/core/renderer';
import { isDefined } from '@js/core/utils/type';
import type { ItemClickEvent } from '@js/ui/context_menu';
import type { Grouping, GroupingTexts } from '@js/ui/data_grid';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { DataController } from '@ts/grids/grid_core/data_controller/data_controller';
import type { ProcessedItem } from '@ts/grids/grid_core/data_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';
import { CLASSES as VIEW_CLASSES } from '@ts/grids/grid_core/views/const';
import type { RowsView } from '@ts/grids/grid_core/views/rows_view';
import type {
  CellRenderOptions,
  ContextMenuItemsOptions,
  GridContextMenuItem,
  ViewCellOptions,
  ViewRowEvent,
} from '@ts/grids/grid_core/views/types';
import { isInfiniteMode, isVirtualPaging } from '@ts/grids/grid_core/virtual_scrolling';

import {
  CONTEXT_MENU_UNGROUP_ALL_COLUMNS_ICON_NAME,
  CONTEXT_MENU_UNGROUP_COLUMN_ICON_NAME,
} from '../const';
import type { GroupContinuationData, GroupingDataControllerExtension, GroupItem } from '../types';

const DATAGRID_EXPAND_CLASS = 'dx-datagrid-expand';

export const groupingRowsViewExtender = (
  Base: ModuleType<RowsView>,
): ModuleType<RowsView> => class GroupingRowsViewExtender extends Base {
  protected declare _dataController: DataController & GroupingDataControllerExtension;

  public getContextMenuItems(
    options: ContextMenuItemsOptions,
  ): GridContextMenuItem[] | undefined {
    const contextMenuEnabled: Grouping['contextMenuEnabled'] = this.option('grouping.contextMenuEnabled');

    if (!contextMenuEnabled || options.row?.rowType !== 'group') {
      return undefined;
    }

    const columnsController = this._columnsController;
    const column = columnsController.columnOption(`groupIndex:${options.row.groupIndex}`);

    if (!column?.allowGrouping) {
      return undefined;
    }

    const groupingTexts: GroupingTexts = this.option('grouping.texts');
    const onItemClick = (e: ItemClickEvent<GridContextMenuItem>): void => {
      if (e.itemData?.value === 'ungroup') {
        columnsController.columnOption(column.dataField, 'groupIndex', -1);
      } else if (e.itemData?.value === 'ungroupAll') {
        columnsController.clearGrouping();
      }
    };

    return [
      {
        text: groupingTexts.ungroup,
        value: 'ungroup',
        onItemClick,
        icon: CONTEXT_MENU_UNGROUP_COLUMN_ICON_NAME,
      },
      {
        text: groupingTexts.ungroupAll,
        value: 'ungroupAll',
        onItemClick,
        icon: CONTEXT_MENU_UNGROUP_ALL_COLUMNS_ICON_NAME,
      },
    ];
  }

  protected _rowClick(e: ViewRowEvent): void {
    const expandMode: Grouping['expandMode'] = this.option('grouping.expandMode');
    const isGroupRowStateChanged = !isInfiniteMode(this.option('scrolling'))
      && expandMode === 'rowClick'
      && $(e.event.target).closest(`.${VIEW_CLASSES.groupRow}`).length;
    const isExpandButtonClicked = $(e.event.target).closest(`.${DATAGRID_EXPAND_CLASS}`).length;

    if (isGroupRowStateChanged || isExpandButtonClicked) {
      this._changeGroupRowState(e);
    }

    super._rowClick(e);
  }

  protected _getCellOptions(options: CellRenderOptions): ViewCellOptions {
    const { data }: { data?: GroupContinuationData } = options.row;

    // The same object: _addWatchMethod's watch/update closures hold it
    return Object.assign(
      super._getCellOptions(options),
      this.getGroupContinuationMessages(options.column, data),
    );
  }

  private _changeGroupRowState(e: ViewRowEvent): void {
    const row: ProcessedItem & Partial<Pick<GroupItem, 'groupIndex'>> = this._dataController
      .items()[e.rowIndex];
    const allowCollapsing = this._columnsController.columnOption(`groupIndex:${row.groupIndex}`, 'allowCollapsing');

    if (row.rowType === 'data' || (row.rowType === 'group' && allowCollapsing !== false)) {
      this._dataController.changeRowExpand(row.key, true);
      e.event.preventDefault();
      e.handled = true;
    }
  }

  private getGroupContinuationMessages(
    column: Column,
    data: GroupContinuationData | undefined,
  ): Pick<ViewCellOptions, 'groupContinuesMessage' | 'groupContinuedMessage'> {
    const isGroupCell = isDefined(column.groupIndex) && !column.command;
    if (!isGroupCell || isVirtualPaging(this.option('scrolling'))) {
      return {};
    }

    const texts: GroupingTexts = this.option('grouping.texts');

    return {
      groupContinuesMessage: data?.isContinuationOnNextPage && texts?.groupContinuesMessage,
      groupContinuedMessage: data?.isContinuation && texts?.groupContinuedMessage,
    };
  }
};
