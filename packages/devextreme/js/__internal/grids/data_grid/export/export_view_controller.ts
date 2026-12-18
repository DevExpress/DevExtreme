import '@js/ui/button';
import '@js/ui/drop_down_button';

import type { DxElement } from '@js/core/element';
import $ from '@js/core/renderer';
import type { Callback } from '@js/core/utils/callbacks';
import type { DeferredObj } from '@js/core/utils/deferred';
import { Deferred, when } from '@js/core/utils/deferred';
import { extend } from '@js/core/utils/extend';
import { format } from '@js/core/utils/string';
import { isDefined, isFunction } from '@js/core/utils/type';
import type { Export } from '@js/ui/data_grid';
import errors from '@js/ui/widget/ui.errors';
import dataGridCore from '@ts/grids/data_grid/core';
import type { SummaryDataControllerExtension, SummaryItem } from '@ts/grids/data_grid/summary/types';
import { isDataColumn } from '@ts/grids/data_grid/utils';
import type { ColumnHeadersView } from '@ts/grids/grid_core/column_headers/column_headers';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';
import type { DataController } from '@ts/grids/grid_core/data_controller/data_controller';
import type { DataSourceController } from '@ts/grids/grid_core/data_source/data_source_controller';
import { prepareItems } from '@ts/grids/grid_core/export';
import type { HeaderPanel } from '@ts/grids/grid_core/header_panel/header_panel';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';
import type { SelectionController } from '@ts/grids/grid_core/selection/selection';
import type { RowsView } from '@ts/grids/grid_core/views/rows_view';
import List from '@ts/ui/list/list.edit.search';

import {
  CLASSES,
  EXPORT_BUTTON_NAME,
  FORMAT_ICONS,
  ICONS,
} from './const';
import { DataProvider } from './data_provider';
import type {
  ColumnWidthsByColumnIndex,
  ExportableColumn,
  ExportColumn,
  ExportEditingController,
  ExportItem,
  ExportMenuItem,
  ExportOptionChanged,
  ExportSummaryItem,
} from './types';

export class ExportController extends dataGridCore.ViewController {
  public _columnsController!: ColumnsController;

  private _dataController!: DataController & SummaryDataControllerExtension;

  private dataSourceController!: DataSourceController;

  private _selectionController!: SelectionController;

  private _headersView!: ColumnHeadersView;

  private _rowsView!: RowsView;

  private editingController!: ExportEditingController;

  private headerPanel?: HeaderPanel;

  public _selectionOnly?: boolean;

  private _isSelectedRows?: boolean;

  private readonly selectionOnlyChanged!: Callback<[]>;

  private getExportToolbarItems(): ExportMenuItem[] {
    const exportOptions: Export = this.option('export');
    const { texts = {}, formats = [] } = exportOptions;

    if (!exportOptions.enabled) {
      return [];
    }

    return formats.flatMap((formatType) => {
      const formatName = formatType === 'xlsx' ? 'Excel' : formatType.toUpperCase();
      const exportAllItem: ExportMenuItem = {
        text: format(texts.exportAll, formatName),
        icon: FORMAT_ICONS[formatType] ?? ICONS.export,
        onClick: () => {
          this.exportTo(false, formatType);
        },
      };

      if (!exportOptions.allowExportSelectedData) {
        return [exportAllItem];
      }

      const exportSelectedItem: ExportMenuItem = {
        text: format(texts.exportSelectedRows, formatName),
        icon: ICONS.exportSelected,
        onClick: () => {
          this.exportTo(true, formatType);
        },
      };

      return [exportAllItem, exportSelectedItem];
    });
  }

  private needDisableExportButton(): boolean {
    const isDataColumnsInvisible = !this._columnsController.hasVisibleDataColumns();
    const hasUnsavedChanges = this.editingController.hasChanges();

    return isDataColumnsInvisible || hasUnsavedChanges;
  }

  private getExportToolbarButton(): ToolbarItem | undefined {
    const items = this.getExportToolbarItems();

    if (items.length === 0) {
      return undefined;
    }

    const baseToolbarButtonOptions: ToolbarItem = {
      name: EXPORT_BUTTON_NAME,
      location: 'after',
      locateInMenu: 'auto',
      sortIndex: 30,
      disabled: this.needDisableExportButton(),
    };

    if (items.length === 1) {
      return {
        ...baseToolbarButtonOptions,
        widget: 'dxButton',
        showText: 'inMenu',
        options: {
          ...items[0],
          hint: items[0].text,
          elementAttr: {
            class: CLASSES.exportButton,
          },
        },
      };
    }

    return {
      ...baseToolbarButtonOptions,
      widget: 'dxDropDownButton',
      options: {
        icon: ICONS.export,
        displayExpr: 'text',
        items,
        hint: this.option('export.texts.exportTo'),
        elementAttr: {
          class: CLASSES.exportButton,
        },
        dropDownOptions: {
          width: 'auto',
          _wrapperClassExternal: CLASSES.exportMenu,
        },
      },
      menuItemTemplate: (_itemData, _itemIndex, itemElement: DxElement): void => {
        this._createComponent($(itemElement), List, { items });
      },
    };
  }

  private updateExportButtonDisabled(): void {
    this.headerPanel?.setToolbarItemDisabled(
      EXPORT_BUTTON_NAME,
      this.needDisableExportButton(),
    );
  }

  public init(): void {
    this.throwWarningIfNoOnExportingEvent();
    this._columnsController = this.getController('columns');
    this._dataController = this.getController('data') as DataController & SummaryDataControllerExtension;
    this.dataSourceController = this.getController('dataSource');
    this._selectionController = this.getController('selection');
    this.editingController = this.getController('editing') as ExportEditingController;
    this._rowsView = this.getView('rowsView');
    this._headersView = this.getView('columnHeadersView');
    this.headerPanel = this.getView('headerPanel');

    this.createAction('onExporting', { excludeValidators: ['disabled', 'readOnly'] });

    this.headerPanel?.registerToolbarItem(
      EXPORT_BUTTON_NAME,
      () => this.getExportToolbarButton(),
    );

    this._columnsController.columnsChanged.add((e) => {
      if (dataGridCore.checkChanges(e.optionNames, ['groupIndex', 'visible', 'all'])) {
        this.updateExportButtonDisabled();
      }
    });

    this.editingController.editingButtonsUpdated.add(() => {
      this.updateExportButtonDisabled();
    });
  }

  private _getEmptyCell(): { caption: string; colspan: number; rowspan: number } {
    return {
      caption: '',
      colspan: 1,
      rowspan: 1,
    };
  }

  /**
   * @extended: adaptivity
   */
  protected _updateColumnWidth(column: ExportColumn, width: number | undefined): void {
    column.width = width;
  }

  private _getColumnWidthsByColumnIndex(
    columns: Column[],
    initialColumnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined,
  ): ColumnWidthsByColumnIndex | undefined {
    if (this._updateLockCount) {
      return initialColumnWidthsByColumnIndex;
    }

    const columnWidths = this._getColumnWidths(this._headersView, this._rowsView);

    if (!columnWidths?.length) {
      return undefined;
    }

    const columnWidthsByColumnIndex: ColumnWidthsByColumnIndex = {};

    for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
      const { index } = columns[columnIndex];

      if (isDefined(index)) {
        columnWidthsByColumnIndex[index] = columnWidths[columnIndex];
      }
    }

    return columnWidthsByColumnIndex;
  }

  private _prepareExportColumn(
    column: ExportColumn,
    columnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined,
  ): void {
    const currentColspan = this._calculateExportColspan(column);

    if (isDefined(currentColspan)) {
      column.exportColspan = currentColspan;
    }

    if (columnWidthsByColumnIndex) {
      this._updateColumnWidth(
        column,
        isDefined(column.index) ? columnWidthsByColumnIndex[column.index] : undefined,
      );
    }
  }

  public _getColumns(
    initialColumnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined,
  ): ExportColumn[][] {
    let result: ExportColumn[][] = [];
    const columnsController = this._columnsController;
    const rowCount = columnsController.getRowCount();

    for (let i = 0; i <= rowCount; i += 1) {
      const currentHeaderRow: ExportColumn[] = [];
      const columns = columnsController.getVisibleColumns(i, true);
      const columnWidthsByColumnIndex = i === rowCount
        ? this._getColumnWidthsByColumnIndex(columns, initialColumnWidthsByColumnIndex)
        : undefined;

      for (const sourceColumn of columns) {
        const column: ExportColumn = extend({}, sourceColumn, {
          dataType: sourceColumn.dataType === 'datetime' ? 'date' : sourceColumn.dataType,
          gridColumn: sourceColumn,
        });

        if (this._needColumnExporting(column)) {
          this._prepareExportColumn(column, columnWidthsByColumnIndex);
          currentHeaderRow.push(column);
        }
      }
      result.push(currentHeaderRow);
    }

    const lastRowColumns = result[rowCount];
    result = prepareItems(result.slice(0, -1), this._getEmptyCell());
    result.push(lastRowColumns);

    return result;
  }

  private _calculateExportColspan(column: ExportableColumn): number | undefined {
    if (!column.isBand) {
      return undefined;
    }
    const childColumns = this._columnsController.getChildrenByBandColumn(column.index, true);
    if (!isDefined(childColumns)) {
      return undefined;
    }
    return childColumns.reduce((result, childColumn) => {
      if (this._needColumnExporting(childColumn)) {
        return result + (this._calculateExportColspan(childColumn) || 1);
      }
      return result;
    }, 0);
  }

  private _needColumnExporting(column: ExportableColumn): boolean {
    return !column.command && (!!column.allowExporting || column.allowExporting === undefined);
  }

  private _getFooterSummaryItems(
    summaryCells: ExportSummaryItem[][],
    isTotal?: boolean,
  ): ExportItem[] {
    const result: ExportItem[] = [];
    let estimatedItemsCount = 1;
    let i = 0;

    do {
      const values: ExportSummaryItem[] = [];
      for (const summaryCell of summaryCells) {
        const itemsLength = summaryCell.length;
        if (estimatedItemsCount < itemsLength) {
          estimatedItemsCount = itemsLength;
        }
        values.push(summaryCell[i]);
      }
      result.push({ values, rowType: isTotal ? 'totalFooter' : 'groupFooter' });
      i += 1;
    } while (i < estimatedItemsCount);

    return result;
  }

  private _hasSummaryGroupFooters(): boolean {
    const groupItems = this.option('summary.groupItems');

    if (isDefined(groupItems)) {
      for (const groupItem of groupItems) {
        if (groupItem.showInGroupFooter) {
          return true;
        }
      }
    }

    return false;
  }

  private _getItemsWithSummaryGroupFooters(sourceItems: ExportItem[]): ExportItem[] {
    let result: ExportItem[] = [];
    let beforeGroupFooterItems: ExportItem[] = [];
    let groupFooterItems: ExportItem[] = [];

    for (const item of sourceItems) {
      if (item.rowType === 'groupFooter') {
        groupFooterItems = this._getFooterSummaryItems(item.summaryCells ?? []);
        result = result.concat(beforeGroupFooterItems, groupFooterItems);
        beforeGroupFooterItems = [];
      } else {
        beforeGroupFooterItems.push(item);
      }
    }

    return result.length ? result : beforeGroupFooterItems;
  }

  private _updateGroupValuesWithSummaryByColumn(sourceItems: ExportItem[]): void {
    for (const item of sourceItems) {
      const { summaryCells } = item;
      const isGroupSummary = item.rowType === 'group' && summaryCells;

      if (!isGroupSummary) {
        // eslint-disable-next-line no-continue
        continue;
      }

      const summaryValues: ExportSummaryItem[][] = [];
      const groupColumnCount = item.values.length;

      for (let j = 1; j < summaryCells.length; j += 1) {
        for (const summaryItem of summaryCells[j]) {
          // eslint-disable-next-line max-depth -- nested in the per-item loop
          if (!summaryItem?.alignByColumn) {
            // eslint-disable-next-line no-continue
            continue;
          }

          summaryValues[j - groupColumnCount] ??= [];
          summaryValues[j - groupColumnCount].push(summaryItem);
        }
      }

      if (summaryValues.length > 0) {
        item.values.push(...summaryValues);
      }
    }
  }

  private _processUnExportedItems(items: ExportItem[]): void {
    const columns = this._columnsController.getVisibleColumns(null, true);
    const groupColumns = this._columnsController.getGroupColumns();

    for (const item of items) {
      let isCommand = false;
      const values: unknown[] = [];
      const summaryCells: ExportSummaryItem[][] = [];

      for (let j = 0; j < columns.length; j += 1) {
        const column = columns[j];
        const isExported = this._needColumnExporting(column);

        isCommand ||= ['detailExpand', 'buttons'].includes(column.type ?? '');

        if (isExported && item.values) {
          const value = item.rowType === 'group' && !values.length
            ? item.key[item.groupIndex]
            : item.values[j];

          values.push(value);
        }

        if (isExported && item.summaryCells) {
          const index = item.rowType === 'group' && !summaryCells.length
            ? j - groupColumns.length + item.groupIndex + (isCommand ? 0 : 1)
            : j;

          summaryCells.push(item.summaryCells[index]);
        }
      }

      if (values.length) {
        item.values = values;
      }
      if (summaryCells.length) {
        item.summaryCells = summaryCells;
      }
    }
  }

  public _getAllItems(data?: unknown, skipFilter = false): DeferredObj<ExportItem[]> {
    const d = Deferred<ExportItem[]>();
    const footerItems = this._dataController.footerItems();
    const totalItem = footerItems.length && footerItems[0];
    const summaryTotalItems = this.option('summary.totalItems');

    when(data).done((loadedData) => {
      // @ts-expect-error when() passes the data on untyped
      this._dataController.loadAllItems(loadedData, skipFilter).done((items, totalAggregates) => {
        // @ts-expect-error loadAllItems() types group rows as ProcessedItem
        let sourceItems: ExportItem[] = items;
        this._updateGroupValuesWithSummaryByColumn(sourceItems);

        if (this._hasSummaryGroupFooters()) {
          sourceItems = this._getItemsWithSummaryGroupFooters(sourceItems);
        }

        let summaryCells = totalItem && totalItem.summaryCells;

        if (isDefined(totalAggregates) && summaryTotalItems) {
          summaryCells = this._getSummaryCells(summaryTotalItems, totalAggregates);
        }

        if (totalItem && summaryCells) {
          const footerSummaryItems = this._getFooterSummaryItems(summaryCells, true);
          sourceItems = sourceItems.concat(footerSummaryItems);
        }

        this._processUnExportedItems(sourceItems);
        d.resolve(sourceItems);
      }).fail((...args: unknown[]) => { d.reject(...args); });
    }).fail((...args: unknown[]) => { d.reject(...args); });

    return d;
  }

  private _getSummaryCells(
    summaryTotalItems: SummaryItem[],
    totalAggregates: unknown[],
  ): ExportSummaryItem[][] {
    return this._dataController.calculateSummaryCells({
      summaryItems: summaryTotalItems,
      aggregates: totalAggregates,
      visibleColumns: this._columnsController.getVisibleColumns(null, true),
      calculateTargetColumnIndex: (summaryItem: SummaryItem, column?: Column): number => (
        isDataColumn(column) ? (column?.index ?? -1) : -1
      ),
    });
  }

  public _getSelectedItems(): DeferredObj<ExportItem[]> {
    if (this.needLoadItemsOnExportingSelectedItems()) {
      return this._getAllItems(
        this._selectionController.loadSelectedItemsWithFilter(),
        true,
      );
    }
    return this._getAllItems(
      this._selectionController.getSelectedRowsData(),
    );
  }

  private _getColumnWidths(
    headersView: ColumnHeadersView | undefined,
    rowsView: RowsView,
  ): number[] {
    return headersView?.isVisible()
      ? headersView.getColumnWidths()
      : rowsView.getColumnWidths();
  }

  private throwWarningIfNoOnExportingEvent(): void {
    const hasOnExporting = this.component.hasActionSubscription?.('onExporting');

    if (this.option('export.enabled') && !hasOnExporting) {
      errors.log('W1024');
    }
  }

  protected callbackNames(): string[] {
    return ['selectionOnlyChanged'];
  }

  private getDataProvider(selectedRowsOnly?: boolean): DataProvider {
    const columnWidths = this._getColumnWidths(this._headersView, this._rowsView);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- assigned in the if below
    let initialColumnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined;
    if (columnWidths?.length) {
      initialColumnWidthsByColumnIndex = {};
      const columnsLastRowVisibleColumns = this._columnsController.getVisibleColumns(
        this._columnsController.getRowCount(),
        true,
      );
      for (let i = 0; i < columnsLastRowVisibleColumns.length; i += 1) {
        const columnIndex = columnsLastRowVisibleColumns[i].index;
        if (isDefined(columnIndex)) {
          initialColumnWidthsByColumnIndex[columnIndex] = columnWidths[i];
        }
      }
    }

    return new DataProvider(this, initialColumnWidthsByColumnIndex, selectedRowsOnly);
  }

  public exportTo(selectedRowsOnly: boolean, exportFormat: string): void {
    this._selectionOnly = selectedRowsOnly;

    const onExporting = this.getAction('onExporting');
    const eventArgs = {
      rtlEnabled: this.option('rtlEnabled'),
      selectedRowsOnly,
      format: exportFormat,
      fileName: 'DataGrid',
      cancel: false,
    };

    if (isFunction(onExporting)) {
      onExporting(eventArgs);
    }
  }

  public publicMethods(): string[] {
    return ['getDataProvider'];
  }

  public selectionOnly(value?: boolean): boolean | undefined {
    if (isDefined(value)) {
      this._isSelectedRows = value;
      this.selectionOnlyChanged.fire();
      return undefined;
    }
    return this._isSelectedRows;
  }

  public optionChanged(args: ExportOptionChanged): void {
    if (args.name === 'export') {
      this.headerPanel?.refreshToolbarByItem(EXPORT_BUTTON_NAME);
      this.throwWarningIfNoOnExportingEvent();
      args.handled = true;

      return;
    }

    super.optionChanged(args);
  }

  private needLoadItemsOnExportingSelectedItems(): boolean {
    return this.option('loadItemsOnExportingSelectedItems')
      ?? (this.dataSourceController.remoteOperations().filtering ?? false);
  }
}
