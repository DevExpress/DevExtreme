import type { DeferredObj } from '@js/core/utils/deferred';
import { when } from '@js/core/utils/deferred';
import { getDefaultAlignment } from '@js/core/utils/position';
import { isDefined } from '@js/core/utils/type';
import dataGridCore from '@ts/grids/data_grid/core';

import type { ExportController } from './export_view_controller';
import type {
  ColumnWidthsByColumnIndex,
  DataProviderOptions,
  ExportCellData,
  ExportColumn,
  ExportGroupItem,
  ExportGroupSummaryItem,
  ExportItem,
  ExportStyle,
  ExportSummaryItem,
} from './types';

export class DataProvider {
  private readonly _exportController: ExportController;

  private readonly _initialColumnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined;

  private readonly _selectedRowsOnly: boolean | undefined;

  private _options!: DataProviderOptions;

  constructor(
    exportController: ExportController,
    initialColumnWidthsByColumnIndex: ColumnWidthsByColumnIndex | undefined,
    selectedRowsOnly: boolean | undefined,
  ) {
    this._exportController = exportController;
    this._initialColumnWidthsByColumnIndex = initialColumnWidthsByColumnIndex;
    this._selectedRowsOnly = selectedRowsOnly;
  }

  private _getGroupValue(item: ExportGroupItem): string {
    const {
      key, data, rowType, groupIndex, summaryCells,
    } = item;
    const groupColumn = this._options.groupColumns[groupIndex];

    const value = dataGridCore.getDisplayValue(
      groupColumn,
      groupColumn.deserializeValue
        ? groupColumn.deserializeValue(key[groupIndex])
        : key[groupIndex],
      data,
      rowType,
    );

    let result = `${groupColumn.caption}: ${dataGridCore.formatValue(value, groupColumn)}`;

    if (summaryCells?.[0]?.length) {
      result += ` ${dataGridCore.getGroupRowSummaryText(summaryCells[0], this._options.summaryTexts)}`;
    }

    return result;
  }

  private _initOptions(): void {
    const exportController = this._exportController;
    const groupColumns = exportController._columnsController.getGroupColumns();
    const isSelectedRowsExport = !!this._selectedRowsOnly || exportController._selectionOnly;

    this._options = {
      columns: exportController._getColumns(this._initialColumnWidthsByColumnIndex),
      groupColumns,
      items: [],
      loadingItems: isSelectedRowsExport
        ? exportController._getSelectedItems()
        : exportController._getAllItems(),
      isHeadersVisible: exportController.option('showColumnHeaders'),
      summaryTexts: exportController.option('summary.texts') ?? {},
      rtlEnabled: exportController.option('rtlEnabled'),
    };
  }

  private getHeaderStyles(): ExportStyle[] {
    return [
      { bold: true, alignment: 'center' },
      { bold: true, alignment: 'left' },
      { bold: true, alignment: 'right' },
    ];
  }

  private getGroupRowStyle(): ExportStyle {
    return {
      bold: true,
      alignment: getDefaultAlignment(this._options.rtlEnabled),
    };
  }

  private getColumnStyles(): ExportStyle[] {
    const columnStyles: ExportStyle[] = [];

    this.getColumns().forEach((column) => {
      columnStyles.push({
        alignment: column.alignment ?? 'left',
        format: column.format,
        dataType: column.dataType,
      });
    });

    return columnStyles;
  }

  public getStyles(): ExportStyle[] {
    return [...this.getHeaderStyles(), ...this.getColumnStyles(), this.getGroupRowStyle()];
  }

  private _getTotalCellStyleId(cellIndex: number): number {
    const alignment = this.getColumns()[cellIndex]?.alignment ?? 'right';
    return this.getHeaderStyles().map((style) => style.alignment).indexOf(alignment);
  }

  public getStyleId(rowIndex: number, cellIndex: number): number {
    if (rowIndex < this.getHeaderRowCount()) {
      return 0;
    }
    if (this.isTotalCell(rowIndex - this.getHeaderRowCount(), cellIndex)) {
      return this._getTotalCellStyleId(cellIndex);
    }
    if (this.isGroupRow(rowIndex - this.getHeaderRowCount())) {
      return this.getHeaderStyles().length + this.getColumns().length;
    }
    return cellIndex + this.getHeaderStyles().length;
  }

  private getColumns(getColumnsByAllRows: true): ExportColumn[][];
  private getColumns(getColumnsByAllRows?: false): ExportColumn[];
  private getColumns(getColumnsByAllRows?: boolean): ExportColumn[] | ExportColumn[][] {
    const { columns } = this._options;

    return getColumnsByAllRows ? columns : columns[columns.length - 1];
  }

  public getColumnsWidths(): (number | string | undefined)[] | undefined {
    const columns = this.getColumns();
    return isDefined(columns)
      ? columns.map((c) => c.width)
      : undefined;
  }

  public getRowsCount(): number {
    return this._options.items.length + this.getHeaderRowCount();
  }

  public getHeaderRowCount(): number {
    if (this.isHeadersVisible()) {
      return this._options.columns.length - 1;
    }
    return 0;
  }

  private isGroupRow(rowIndex: number): boolean {
    return rowIndex < this._options.items.length && this._options.items[rowIndex].rowType === 'group';
  }

  public getGroupLevel(rowIndex: number): number {
    const item = this._options.items[rowIndex - this.getHeaderRowCount()];
    const groupIndex = item?.groupIndex;

    if (item?.rowType === 'totalFooter') {
      return 0;
    }
    return isDefined(groupIndex) ? groupIndex : this._options.groupColumns.length;
  }

  public getCellType(rowIndex: number, cellIndex: number): string | undefined {
    const columns = this.getColumns();

    if (rowIndex < this.getHeaderRowCount()) {
      return 'string';
    }
    const itemIndex = rowIndex - this.getHeaderRowCount();

    if (cellIndex < columns.length) {
      const item = this._options.items.length && this._options.items[itemIndex];
      const column = columns[cellIndex];

      if (item && item.rowType === 'data') {
        const value = item.values[cellIndex];
        if (isFinite(Number(value)) && !isDefined(column.customizeText)) {
          return isDefined(column.lookup) ? column.lookup.dataType : column.dataType;
        }
      }
      return 'string';
    }

    return undefined;
  }

  public ready(): DeferredObj<ExportItem[]> {
    this._initOptions();
    const options = this._options;

    return when(options.loadingItems).done((items) => {
      options.items = items;
    }).fail(() => {
      options.items = [];
    });
  }

  private _convertFromGridGroupSummaryItems(
    gridGroupSummaryItems: ExportSummaryItem[] | undefined,
  ): ExportGroupSummaryItem[] | undefined {
    if (isDefined(gridGroupSummaryItems) && gridGroupSummaryItems.length > 0) {
      return gridGroupSummaryItems.map((item) => ({ value: item.value, name: item.name }));
    }

    return undefined;
  }

  public getCellData(rowIndex: number, cellIndex: number, isExcelJS?: boolean): ExportCellData {
    const result: ExportCellData = { cellSourceData: {}, value: undefined };
    const columns = this.getColumns();

    if (rowIndex < this.getHeaderRowCount()) {
      const columnsRow = this.getColumns(true)[rowIndex];
      const column = columnsRow[cellIndex];
      result.cellSourceData.rowType = 'header';
      result.cellSourceData.column = column?.gridColumn;
      result.value = column?.caption;
      return result;
    }

    const itemIndex = rowIndex - this.getHeaderRowCount();
    const item = this._options.items.length && this._options.items[itemIndex];

    if (!item) {
      return result;
    }

    const itemValues = item.values;
    result.cellSourceData.rowType = item.rowType;
    result.cellSourceData.column = columns[cellIndex]?.gridColumn;

    switch (item.rowType) {
      case 'groupFooter':
      case 'totalFooter':
        if (cellIndex < itemValues.length) {
          const value = item.values[cellIndex];
          if (isDefined(value)) {
            result.cellSourceData.value = value.value;
            result.cellSourceData.totalSummaryItemName = value.name;
            result.value = dataGridCore.getSummaryText(value, this._options.summaryTexts);
          } else {
            result.cellSourceData.value = undefined;
          }
        }
        return result;
      case 'group': {
        result.cellSourceData.groupIndex = item.groupIndex;
        if (cellIndex < 1) {
          result.cellSourceData.column = this._options.groupColumns[item.groupIndex];
          result.cellSourceData.value = item.key[item.groupIndex];
          result.cellSourceData.groupSummaryItems = this._convertFromGridGroupSummaryItems(
            item.summaryCells[0],
          );
          result.value = this._getGroupValue(item);
          return result;
        }
        const summaryItems = item.values[cellIndex];
        if (!Array.isArray(summaryItems)) {
          result.cellSourceData.value = undefined;
          return result;
        }
        result.cellSourceData.groupSummaryItems = this._convertFromGridGroupSummaryItems(
          summaryItems,
        );
        let summaryText = '';
        const separator = isExcelJS ? '\n' : ' \n ';
        for (let i = 0; i < summaryItems.length; i += 1) {
          summaryText += (i > 0 ? separator : '')
            + dataGridCore.getSummaryText(summaryItems[i], this._options.summaryTexts);
        }
        result.value = summaryText;
        return result;
      }
      default: {
        const column = columns[cellIndex];
        if (column) {
          const value = itemValues[cellIndex];
          // similar to 'grid_core/views/rows_view.ts: _getCellOptions'
          const displayValue = dataGridCore.getDisplayValue(column, value, item.data, item.rowType);
          const isFormatted = !isFinite(displayValue) || isDefined(column.customizeText);
          const isBooleanCustomizeText = isDefined(column.customizeText)
            && column.customizeText === this._exportController._columnsController.getCustomizeTextByDataType('boolean');

          if (isFormatted && isExcelJS && isBooleanCustomizeText) {
            result.value = displayValue;
          } else if (isFormatted) {
            result.value = dataGridCore.formatValue(displayValue, column);
          } else {
            result.value = displayValue;
          }

          result.cellSourceData.value = value;
        }
        result.cellSourceData.data = item.data;
        return result;
      }
    }
  }

  private isHeadersVisible(): boolean | undefined {
    return this._options.isHeadersVisible;
  }

  private isTotalCell(rowIndex: number, cellIndex: number): boolean | undefined {
    const { items } = this._options;
    const item = items[rowIndex];
    const isSummaryAlignByColumn = item.summaryCells?.[cellIndex]
      && item.summaryCells[cellIndex].length > 0
      && item.summaryCells[cellIndex][0].alignByColumn;

    return item?.rowType === 'groupFooter'
      || item.rowType === 'totalFooter'
      || isSummaryAlignByColumn;
  }

  public getCellMerging(
    rowIndex: number,
    cellIndex: number,
  ): { colspan: number; rowspan: number } {
    const { columns } = this._options;
    const column = columns[rowIndex]?.[cellIndex];

    return column ? {
      colspan: (column.exportColspan || 1) - 1,
      rowspan: (column.rowspan || 1) - 1,
    } : { colspan: 0, rowspan: 0 };
  }

  public getFrozenArea(): { x: number; y: number } {
    return { x: 0, y: this.getHeaderRowCount() };
  }
}
