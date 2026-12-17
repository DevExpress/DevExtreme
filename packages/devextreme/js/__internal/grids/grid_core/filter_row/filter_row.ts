import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import type { InitializedEvent as ButtonInitializedEvent } from '@js/ui/button';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type {
  DataFilter, FilterSourceContext,
} from '@ts/grids/grid_core/filter/types';
import type { HeaderPanel } from '@ts/grids/grid_core/header_panel/header_panel';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';
import { isOptionAffected } from '@ts/grids/grid_core/header_panel/utils';
import modules from '@ts/grids/grid_core/modules/modules';
import type { OptionChanged } from '@ts/grids/grid_core/types';

import { APPLY_FILTER_BUTTON_NAME, APPLY_FILTER_BUTTON_OPTION_NAMES, CLASSES } from './const';
import { createFilterRowExpressions, isOnClickApplyFilterMode } from './utils';

export class ApplyFilterViewController extends modules.ViewController {
  private headerPanel?: HeaderPanel;

  private _columnsController!: ColumnsController;

  public init(): void {
    this._columnsController = this.getController('columns');
    this.headerPanel = this.getView('headerPanel');

    this.headerPanel?.registerToolbarItem(
      APPLY_FILTER_BUTTON_NAME,
      () => this.getApplyFilterToolbarItem(),
    );
  }

  public optionChanged(args: OptionChanged): void {
    if (isOptionAffected(args.fullName, args.value, APPLY_FILTER_BUTTON_OPTION_NAMES)) {
      this.headerPanel?.refreshToolbarByItem(APPLY_FILTER_BUTTON_NAME);
      return;
    }

    super.optionChanged(args);
  }

  public isFilterSourceActive({ columnSourcesActive }: FilterSourceContext): boolean {
    return columnSourcesActive;
  }

  public getFilterExpressions({
    excludedColumn,
    columnsController,
  }: FilterSourceContext): DataFilter[] {
    const columns: Column[] = columnsController.getVisibleColumns(null, true);

    return createFilterRowExpressions(columns, excludedColumn);
  }

  private getApplyFilterToolbarItem(): ToolbarItem | undefined {
    if (!this.option('filterRow.visible') || !isOnClickApplyFilterMode(this)) {
      return undefined;
    }

    const hintText = this.option('filterRow.applyFilterText');
    const columns = this._columnsController.getColumns();
    const disabled = !columns.some((column) => column.bufferedFilterValue !== undefined);
    const buttonClass = this.headerPanel?.getToolbarButtonClass(CLASSES.applyButton) ?? '';

    return {
      widget: 'dxButton',
      options: {
        icon: 'apply-filter',
        disabled,
        onClick: (): void => {
          this.applyFilter();
        },
        hint: hintText,
        text: hintText,
        onInitialized: (e: ButtonInitializedEvent): void => {
          $(e.element).addClass(buttonClass);
        },
      },
      showText: 'inMenu',
      name: APPLY_FILTER_BUTTON_NAME,
      location: 'after',
      locateInMenu: 'auto',
      sortIndex: 10,
    };
  }

  public setHighLight($element: dxElementWrapper | undefined, value: boolean): void {
    if (isOnClickApplyFilterMode(this)) {
      $element
        ?.toggleClass(CLASSES.highlightOutline, value)
        .closest(`.${CLASSES.editorCell}`)
        .toggleClass(CLASSES.filterModified, value);
      this.headerPanel?.setToolbarItemDisabled(APPLY_FILTER_BUTTON_NAME, !value);
    }
  }

  public applyFilter(): void {
    const columns = this._columnsController.getColumns();

    this._columnsController.beginUpdate();
    for (let i = 0; i < columns.length; i += 1) {
      const column = columns[i];
      const { bufferedFilterValue, bufferedSelectedFilterOperation } = column;
      if (bufferedFilterValue !== undefined) {
        this._columnsController.columnOption(i, 'filterValue', bufferedFilterValue);
        column.bufferedFilterValue = undefined;
      }
      if (bufferedSelectedFilterOperation !== undefined) {
        this._columnsController.columnOption(i, 'selectedFilterOperation', bufferedSelectedFilterOperation);
        column.bufferedSelectedFilterOperation = undefined;
      }
    }
    this._columnsController.endUpdate();
    this.removeHighLights();
  }

  private removeHighLights(): void {
    if (isOnClickApplyFilterMode(this)) {
      // TODO getView
      const columnHeadersViewElement = this.getView('columnHeadersView').element();
      columnHeadersViewElement?.find(`.${this.addWidgetPrefix(CLASSES.filterRow)} .${CLASSES.highlightOutline}`).removeClass(CLASSES.highlightOutline);
      columnHeadersViewElement?.find(`.${this.addWidgetPrefix(CLASSES.filterRow)} .${CLASSES.filterModified}`).removeClass(CLASSES.filterModified);
      this.headerPanel?.setToolbarItemDisabled(APPLY_FILTER_BUTTON_NAME, true);
    }
  }
}
