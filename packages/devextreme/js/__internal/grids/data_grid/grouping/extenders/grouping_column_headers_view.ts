import { isDefined } from '@js/core/utils/type';
import type { ItemClickEvent } from '@js/ui/context_menu';
import type { Grouping, GroupingTexts } from '@js/ui/data_grid';
import type { ColumnHeadersView } from '@ts/grids/grid_core/column_headers/column_headers';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { ModuleType } from '@ts/grids/grid_core/types';
import type { ContextMenuItemsOptions, GridContextMenuItem } from '@ts/grids/grid_core/views/types';

import {
  CONTEXT_MENU_GROUP_BY_COLUMN_ICON_NAME,
  CONTEXT_MENU_UNGROUP_ALL_COLUMNS_ICON_NAME,
  CONTEXT_MENU_UNGROUP_COLUMN_ICON_NAME,
} from '../const';
import { allowDragging, onGroupingMenuItemClick } from '../utils';

export const groupingColumnHeadersViewExtender = (
  Base: ModuleType<ColumnHeadersView>,
): ModuleType<ColumnHeadersView> => class GroupingColumnHeadersViewExtender extends Base {
  public getContextMenuItems(
    options: ContextMenuItemsOptions,
  ): GridContextMenuItem[] | undefined {
    const groupItems: GridContextMenuItem[] = [];
    const contextMenuEnabled: Grouping['contextMenuEnabled'] = this.option('grouping.contextMenuEnabled');
    let items = super.getContextMenuItems(options);
    const rowType = options.row?.rowType;

    if (contextMenuEnabled && (rowType === 'header' || rowType === 'detailAdaptive')) {
      const { column, rowIndex } = options;

      if (
        column
        && !column.command
        && (!isDefined(column.allowGrouping) || column.allowGrouping)
      ) {
        const groupingTexts: GroupingTexts = this.option('grouping.texts');
        const isColumnGrouped = isDefined(column.groupIndex) && column.groupIndex > -1;
        const onItemClick = (e: ItemClickEvent<GridContextMenuItem>): void => {
          onGroupingMenuItemClick(this.getKeyboardNavigationController(), column, rowIndex, e);
        };

        groupItems.push({
          text: groupingTexts.groupByThisColumn,
          value: 'group',
          beginGroup: true,
          disabled: isColumnGrouped,
          onItemClick,
          icon: CONTEXT_MENU_GROUP_BY_COLUMN_ICON_NAME,
        });

        if (column.showWhenGrouped) {
          groupItems.push({
            text: groupingTexts.ungroup,
            value: 'ungroup',
            disabled: !isColumnGrouped,
            onItemClick,
            icon: CONTEXT_MENU_UNGROUP_COLUMN_ICON_NAME,
          });
        }

        groupItems.push({
          text: groupingTexts.ungroupAll,
          value: 'ungroupAll',
          onItemClick,
          icon: CONTEXT_MENU_UNGROUP_ALL_COLUMNS_ICON_NAME,
        });
      }
    }

    if (groupItems.length) {
      items = items ?? [];

      const clearSortingItemIndex = items.findIndex((item) => item.name === 'clearSorting') + 1;

      items.splice(clearSortingItemIndex, 0, ...groupItems);
    }

    return items;
  }

  public allowDragging(column: Column): boolean | undefined {
    return allowDragging(this.option('groupPanel'), column) || super.allowDragging(column);
  }
};
