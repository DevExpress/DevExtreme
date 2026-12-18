import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import { getHeight } from '@js/core/utils/size';
import { isDefined } from '@js/core/utils/type';
import type { DxEvent } from '@js/events';
import type { ItemClickEvent } from '@js/ui/context_menu';
import type {
  Grouping, GroupingTexts, GroupPanel, Properties,
} from '@js/ui/data_grid';
import { restoreFocus, setTabIndex } from '@js/ui/shared/accessibility';
import gridCore from '@ts/grids/data_grid/core';
import type { GroupPanelKeyboardNavigationController } from '@ts/grids/data_grid/keyboard_navigation/group_panel_keyboard_navigation';
import { registerKeyboardAction } from '@ts/grids/grid_core/accessibility';
import type { Column, ColumnsChanges } from '@ts/grids/grid_core/columns_controller/types';
import { ColumnContextMenuMixin } from '@ts/grids/grid_core/context_menu/column_context_menu_mixin';
import type { HeaderPanel } from '@ts/grids/grid_core/header_panel/header_panel';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';
import type { ModuleType, OptionChanged, OptionChangedFor } from '@ts/grids/grid_core/types';
import type {
  BoundingRect,
  ContextMenuItemsOptions,
  GridContextMenuItem,
} from '@ts/grids/grid_core/views/types';

import {
  CLASSES,
  CONTEXT_MENU_UNGROUP_ALL_COLUMNS_ICON_NAME,
  CONTEXT_MENU_UNGROUP_COLUMN_ICON_NAME,
} from '../const';
import { allowDragging, isGroupPanelVisible, onGroupingMenuItemClick } from '../utils';

const HEADER_FILTER_CLASS_SELECTOR = '.dx-header-filter';

export const groupingHeaderPanelViewExtender = (
  Base: ModuleType<HeaderPanel>,
): ModuleType<HeaderPanel> => class GroupingHeaderPanelViewExtender
  extends ColumnContextMenuMixin(Base) {
  protected _getToolbarItems(): ToolbarItem[] {
    return this._appendGroupingItem(super._getToolbarItems());
  }

  private _appendGroupingItem(items: ToolbarItem[]): ToolbarItem[] {
    if (this._isGroupPanelVisible()) {
      let isRendered = false;
      const toolbarItem: ToolbarItem = {
        template: (): dxElementWrapper => {
          const $groupPanel = $('<div>').addClass(CLASSES.groupPanel);
          this._updateGroupPanelContent($groupPanel);
          registerKeyboardAction('groupPanel', this, $groupPanel, undefined, this._handleActionKeyDown.bind(this));
          return $groupPanel;
        },
        name: 'groupPanel',
        onItemRendered: (): void => {
          if (isRendered) {
            this.renderCompleted.fire();
          }
          isRendered = true;
        },
        location: 'before',
        locateInMenu: 'never',
        sortIndex: 1,
      };

      items.push(toolbarItem);
      this.updateToolbarDimensions();
    }

    return items;
  }

  private _handleActionKeyDown(args: { event: DxEvent }): void {
    const { event } = args;
    const $target = $(event.target);
    const groupColumnIndex = $target.closest(`.${CLASSES.groupPanelItem}`).index();
    const column = this._columnsController.getGroupColumns()[groupColumnIndex];
    const columnIndex = column?.index;

    if (!$target.is(HEADER_FILTER_CLASS_SELECTOR)) {
      // @ts-expect-error _processGroupItemAction is defined by sorting
      this._processGroupItemAction(columnIndex);
    } else if (isDefined(columnIndex)) {
      this._headerFilterController.showHeaderFilterMenu(columnIndex, true);
    }

    event.preventDefault();
  }

  private _isGroupPanelVisible(): boolean {
    return isGroupPanelVisible(this.option('groupPanel'));
  }

  private _renderGroupPanelItems($groupPanel: dxElementWrapper, groupColumns: Column[]): void {
    $groupPanel.empty();

    groupColumns.forEach((groupColumn) => {
      this._createGroupPanelItem($groupPanel, groupColumn);
    });

    restoreFocus(this);
  }

  protected _createGroupPanelItem(
    $rootElement: dxElementWrapper,
    groupColumn: Column,
  ): dxElementWrapper {
    const $groupPanelItem = $('<div>')
      .addClass(groupColumn.cssClass ?? '')
      .addClass(CLASSES.groupPanelItem)
      .data('columnData', groupColumn)
      .appendTo($rootElement)
      .text(groupColumn.caption ?? '');

    setTabIndex(this, $groupPanelItem);

    return $groupPanelItem;
  }

  private getGroupAndUngroupItems(options: ContextMenuItemsOptions): GridContextMenuItem[] {
    const { column } = options;
    const contextMenuEnabled: Grouping['contextMenuEnabled'] = this.option('grouping.contextMenuEnabled');

    if (contextMenuEnabled && column) {
      const isGroupingAllowed = isDefined(column.allowGrouping) ? column.allowGrouping : true;

      if (isGroupingAllowed) {
        const isColumnGrouped = isDefined(column.groupIndex) && column.groupIndex > -1;
        const groupingTexts: GroupingTexts = this.option('grouping.texts');
        const onItemClick = (e: ItemClickEvent<GridContextMenuItem>): void => {
          onGroupingMenuItemClick(this.getKeyboardNavigationController(), column, 0, e);
        };

        return [
          {
            text: groupingTexts.ungroup,
            value: 'ungroup',
            disabled: !isColumnGrouped,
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
    }

    return [];
  }

  protected _columnOptionChanged(e?: ColumnsChanges): void {
    if (
      e
      && !this._requireReady
      && !gridCore.checkChanges(e.optionNames, ['width', 'visibleWidth'])
    ) {
      const $groupPanel = this.element()?.find(`.${CLASSES.groupPanel}`);

      if ($groupPanel?.length) {
        this._updateGroupPanelContent($groupPanel);
        this.updateToolbarDimensions();
        this.renderCompleted.fire();
      }
    }
    super._columnOptionChanged();
  }

  private _updateGroupPanelContent($groupPanel: dxElementWrapper): void {
    const groupColumns = this.getColumns();
    const groupPanelOptions: GroupPanel = this.option('groupPanel');

    this._renderGroupPanelItems($groupPanel, groupColumns);

    if (groupPanelOptions.allowColumnDragging && !groupColumns.length) {
      $('<div>')
        .addClass(CLASSES.groupPanelMessage)
        .text(groupPanelOptions.emptyPanelText ?? '')
        .appendTo($groupPanel);

      $groupPanel.closest(`.${CLASSES.groupPanelContainer}`).addClass(CLASSES.groupPanelLabel);
      $groupPanel.closest(`.${CLASSES.groupPanelLabel}`).css('maxWidth', 'none');
    }
  }

  public allowDragging(column: Column): boolean {
    return allowDragging(this.option('groupPanel'), column);
  }

  public getColumnElements(): dxElementWrapper | undefined {
    return this.element()?.find(`.${CLASSES.groupPanelItem}`);
  }

  public getColumns(): Column[] {
    return this._columnsController.getGroupColumns();
  }

  public getBoundingRect(): BoundingRect | null {
    const $element = this.element();

    if ($element?.find(`.${CLASSES.groupPanel}`).length) {
      const offset = $element.offset();

      if (offset) {
        return {
          top: offset.top,
          bottom: offset.top + Number(getHeight($element)),
        };
      }
    }
    return null;
  }

  public getName(): string {
    return 'group';
  }

  public hasGroupedColumns(): boolean {
    return this._isGroupPanelVisible() && !!this.getColumns().length;
  }

  public optionChanged(args: OptionChanged | OptionChangedFor<Pick<Properties, 'groupPanel'>>): void {
    if (args.name === 'groupPanel') {
      this._invalidate();
      args.handled = true;
    } else {
      super.optionChanged(args);
    }
  }

  public getKeyboardNavigationController(): GroupPanelKeyboardNavigationController {
    return this.getController('groupPanelKeyboardNavigation');
  }

  public isColumnReorderingEnabled(column: Column): boolean {
    return this.allowDragging(column);
  }

  public getContextMenuItems(
    options: ContextMenuItemsOptions,
  ): GridContextMenuItem[] | undefined {
    let items = super.getContextMenuItems(options);
    const $groupedColumnElement = $(options.targetElement).closest(`.${CLASSES.groupPanelItem}`);

    if (!$groupedColumnElement.length) {
      return undefined;
    }

    options.column = this._columnsController.columnOption(`groupIndex:${$groupedColumnElement.index()}`);

    const groupAndUngroupItems = this.getGroupAndUngroupItems(options);

    if (groupAndUngroupItems?.length) {
      items = items ?? [];
      items.push(...groupAndUngroupItems);
    }

    const moveColumnItems = this.getMoveColumnContextMenuItems(options);

    if (moveColumnItems?.length) {
      items = items ?? [];
      items.push(...moveColumnItems);
    }

    return items;
  }
};
