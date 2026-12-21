import type { DataType, HorizontalAlignment, SortOrder } from '@js/common';
import type { Format } from '@js/common/core/localization';
import numberLocalization from '@js/common/core/localization/number';
import type { ColumnBase, ColumnCustomizeTextArg } from '@js/common/grids';
import dateSerialization from '@js/core/utils/date_serialization';
import { getDefaultAlignment } from '@js/core/utils/position';
import {
  isDefined, isNumeric, isString, type,
} from '@js/core/utils/type';
import type { DataGridCommandColumnType } from '@js/ui/data_grid';
import { getNumberFormatLocale } from '@ts/core/global_format_config';
import { CLASSES as COLUMN_HEADERS_CLASSES } from '@ts/grids/grid_core/column_headers/const';

import { AI_COLUMN_NAME } from '../ai_column/const';
import type { RawItemData } from '../data_source_adapter/types';
import gridCoreUtils from '../utils';
import {
  COMMAND_COLUMNS_WITH_REQUIRED_NAMES,
  GROUP_COMMAND_COLUMN_NAME,
  USER_STATE_FIELD_NAMES,
  USER_STATE_FIELD_NAMES_15_1,
} from './const';
import type {
  BandColumnsCache, Column, ColumnChangeType, ColumnIdentifier, ColumnUserState,
  ValueSerializers, WithCellValueCalculator,
} from './types';

export const hasCellValueCalculator = <T extends { calculateCellValue?: unknown }>(
  item: T,
): item is WithCellValueCalculator<T> => Boolean(item.calculateCellValue);

export const setFilterOperationsAsDefaultValues = (column: Column): void => {
  column.filterOperations = column.defaultFilterOperations;
};

export function isUserStateColumn(
  column: ColumnUserState | undefined,
  userStateColumn: ColumnUserState | undefined,
): boolean {
  if (!column || !userStateColumn) {
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const isNameMatched = userStateColumn.name === (column.name || column.dataField);
  const isDataFieldMatched = userStateColumn.dataField === column.dataField;

  return isNameMatched && (isDataFieldMatched || !!column.name);
}

export const getParentBandColumns = (
  columnIndex: number | undefined,
  columnParentByIndex: Record<number, Column>,
): Column[] => {
  const result: Column[] = [];
  let parent = isDefined(columnIndex) ? columnParentByIndex[columnIndex] : undefined;

  while (parent) {
    result.unshift(parent);
    parent = isDefined(parent.index) ? columnParentByIndex[parent.index] : undefined;
  }

  return result;
};

export const getChildrenByBandColumn = (
  columnIndex: number | undefined,
  columnChildrenByIndex: BandColumnsCache['columnChildrenByIndex'],
  recursive: boolean,
): Column[] => {
  const children: Column[] = [];
  const directChildren = isDefined(columnIndex) ? columnChildrenByIndex[columnIndex] : undefined;

  directChildren?.forEach((column) => {
    if (isDefined(column.groupIndex) && !column.showWhenGrouped) {
      return;
    }

    children.push(column);

    if (recursive && column.isBand) {
      children.push(...getChildrenByBandColumn(column.index, columnChildrenByIndex, recursive));
    }
  });

  return children;
};

export const getValueDataType = (value: unknown): Exclude<DataType, 'datetime'> | undefined => {
  const dataType = type(value);

  if (
    dataType === 'string'
    || dataType === 'boolean'
    || dataType === 'number'
    || dataType === 'date'
    || dataType === 'object'
  ) {
    return dataType;
  }

  return undefined;
};

export const getSerializationFormat = (
  dataType: string | undefined,
  value: unknown,
): string | null | undefined => {
  switch (dataType) {
    case 'date':
    case 'datetime':
      return dateSerialization.getDateSerializationFormat(value);
    case 'number':
      if (isString(value)) {
        return 'string';
      }

      if (isNumeric(value)) {
        return null;
      }

      return undefined;
    default:
      return undefined;
  }
};

export const updateSerializers = (
  options: ValueSerializers,
  dataType: string | undefined,
): void => {
  if (options.deserializeValue) {
    return;
  }

  if (gridCoreUtils.isDateType(dataType)) {
    options.deserializeValue = dateSerialization.deserializeDate;
    options.serializeValue = function serializeDateValue(
      this: ValueSerializers,
      value: unknown,
    ): unknown {
      return isString(value)
        ? value
        : dateSerialization.serializeDate(value, this.serializationFormat);
    };
  }
  if (dataType === 'number') {
    options.deserializeValue = (value): unknown => {
      const parsedValue = parseFloat(value as string);
      return isNaN(parsedValue) ? value : parsedValue;
    };
    options.serializeValue = function serializeNumberValue(
      this: ValueSerializers,
      value: unknown,
      target: string | undefined,
    ): unknown {
      if (target === 'filter') {
        return value;
      }
      return isDefined(value) && this.serializationFormat === 'string' ? (value as number | string).toString() : value;
    };
  }
};

export const getAlignmentByDataType = (
  dataType: string | undefined,
  isRTL?: boolean,
): HorizontalAlignment => {
  switch (dataType) {
    case 'number':
      return 'right';
    case 'boolean':
      return 'center';
    default:
      return getDefaultAlignment(isRTL);
  }
};

export function customizeTextForBooleanDataType(
  this: ColumnBase,
  e: ColumnCustomizeTextArg,
): string {
  if (e.value === true) {
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    return this.trueText || 'true';
  } if (e.value === false) {
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    return this.falseText || 'false';
  }

  return e.valueText ?? '';
}

export const getCustomizeTextByDataType = (dataType: string | undefined): ColumnBase['customizeText'] => {
  if (dataType === 'boolean') {
    return customizeTextForBooleanDataType;
  }

  return undefined;
};

export const isSortOrderValid = (
  sortOrder: string | null | undefined,
): sortOrder is SortOrder => sortOrder === 'asc' || sortOrder === 'desc';

function copyColumnStateField<T extends keyof ColumnUserState>(
  column: Column,
  columnState: ColumnUserState,
  fieldName: T,
): void {
  column[fieldName] = columnState[fieldName];
}

export function applyColumnStateFields(
  column: Column,
  columnState: ColumnUserState | undefined,
  ignoreColumnOptionNames: string[],
): void {
  if (!columnState) {
    return;
  }

  USER_STATE_FIELD_NAMES.forEach((fieldName) => {
    if (ignoreColumnOptionNames.includes(fieldName)) {
      return;
    }

    if (fieldName === 'dataType') {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      column.dataType = column.dataType || columnState.dataType;
    } else if ((USER_STATE_FIELD_NAMES_15_1 as readonly string[]).includes(fieldName)) {
      if (fieldName in columnState) {
        copyColumnStateField(column, columnState, fieldName);
      }
    } else {
      if (fieldName === 'selectedFilterOperation' && columnState.selectedFilterOperation) {
        column.defaultSelectedFilterOperation = column.selectedFilterOperation ?? null;
      }
      copyColumnStateField(column, columnState, fieldName);
    }
  });
}

export const resolveChangeType = (optionName: string): ColumnChangeType => {
  switch (optionName) {
    case 'groupIndex':
    case 'calculateGroupValue':
      return 'grouping';
    case 'sortIndex':
    case 'sortOrder':
    case 'calculateSortValue':
      return 'sorting';
    default:
      return 'columns';
  }
};

export function defaultSetCellValue(this: Column, data: RawItemData, value: unknown): void {
  if (!this.dataField) {
    return;
  }
  const path = this.dataField.split('.');
  const dotCount = path.length - 1;
  const serializedValue = this.serializeValue ? this.serializeValue(value) : value;
  let targetData = data;

  for (let i = 0; i < dotCount; i += 1) {
    const name = path[i];
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    const nestedData = (targetData[name] || {}) as RawItemData;
    targetData[name] = nestedData;
    targetData = nestedData;
  }
  targetData[path[dotCount]] = serializedValue;
}

export const getDataColumns = (
  visibleColumnsByRow: Column[][],
  rowIndex = 0,
  bandColumnId?: number,
): Column[] => {
  const dataColumns: Column[] = [];

  visibleColumnsByRow[rowIndex]?.forEach((column) => {
    if (column.ownerBand !== bandColumnId && column.type !== GROUP_COMMAND_COLUMN_NAME) {
      return;
    }

    if (column.isBand && column.colspan) {
      dataColumns.push(...getDataColumns(visibleColumnsByRow, rowIndex + 1, column.index));
      return;
    }

    if (!column.command || rowIndex < 1) {
      dataColumns.push(column);
    }
  });

  return dataColumns;
};

export const processExpandColumns = (
  columns: Column[],
  expandColumns: Column[],
  commandType: DataGridCommandColumnType,
  columnIndex: number,
  rowspan: number,
): void => {
  const expandColumnsByType = expandColumns
    .filter((column) => column.type === commandType)
    .map((column): Column => (rowspan > 1 ? { ...column, rowspan } : column));

  const customExpandColumnIndex = columns.findIndex((column) => column.type === commandType);
  const targetIndex = customExpandColumnIndex >= 0 ? customExpandColumnIndex : columnIndex;
  const deleteCount = customExpandColumnIndex >= 0 ? 1 : 0;

  columns.splice(targetIndex, deleteCount, ...expandColumnsByType);
};

export const digitsCount = (number: number): number => {
  let count = 0;
  let rest = number;

  while (rest > 1) {
    rest /= 10;
    count += 1;
  }

  return count;
};

export const numberToString = (number: number, length: number): string => {
  const str = number.toString();
  const leadingZeros = '0'.repeat(Math.max(length - str.length, 0));

  return `${leadingZeros}${str}`;
};

export const getCommandColumnIndex = (
  column: Column,
  commandColumns: Column[],
  asExpandColumn = false,
): number => {
  if (!column.type && !column.command) {
    return -1;
  }

  const columnType = asExpandColumn ? 'expand' : column.type;

  return commandColumns.reduce(
    (foundIndex, commandColumn, index) => (
      commandColumn.type === columnType || commandColumn.command === column.command
        ? index
        : foundIndex
    ),
    -1,
  );
};

export const convertOwnerBandToColumnReference = (columns: Column[]): void => {
  columns.forEach((column) => {
    if (isDefined(column.ownerBand)) {
      // @ts-expect-error ownerBand holds the band column until updateColumnIndexes sets its index
      column.ownerBand = columns[column.ownerBand];
    }
  });
};

export const findColumn = (
  columns: Column[],
  identifier: ColumnIdentifier | undefined,
): Column | undefined => {
  if (identifier === undefined) {
    return undefined;
  }

  if (isString(identifier)) {
    const separatorIndex = identifier.indexOf(':');

    if (separatorIndex > 0) {
      const optionName = identifier.slice(0, separatorIndex);
      const optionValue = identifier.slice(separatorIndex + 1);

      return columns.find((column) => `${column[optionName]}` === optionValue);
    }
  }

  for (const optionName of ['index', 'name', 'dataField', 'caption'] as const) {
    const foundColumn = columns.find((column) => column[optionName] === identifier);

    if (foundColumn) {
      return foundColumn;
    }
  }

  return undefined;
};

export const sortColumnsByCaption = (
  columns: Pick<Column, 'caption'>[],
  sortOrder: SortOrder | undefined,
): void => {
  if (!isSortOrderValid(sortOrder)) {
    return;
  }

  const sign = sortOrder === 'asc' ? 1 : -1;

  columns.sort((column1, column2) => {
    const caption1 = column1.caption ?? '';
    const caption2 = column2.caption ?? '';

    return sign * caption1.localeCompare(caption2);
  });
};

export const strictParseNumber = (text: string, format: Format): number | undefined => {
  const locale = getNumberFormatLocale(format);
  const parsedValue = numberLocalization.parse(text, { locale });

  if (isNumeric(parsedValue)) {
    const formattedValue = numberLocalization.format(parsedValue, format);
    const formattedValueWithDefaultFormat = numberLocalization.format(
      parsedValue,
      { type: 'decimal', locale },
    );

    if (formattedValue === text || formattedValueWithDefaultFormat === text) {
      return parsedValue;
    }
  }

  return undefined;
};

export const isColumnNameRequired = (column: Column): boolean => (
  COMMAND_COLUMNS_WITH_REQUIRED_NAMES.includes(column.type ?? '')
);

export const columnHasValue = (column: Column): boolean => (
  !column.command || column.type === AI_COLUMN_NAME
);

export const getColumnHeaderCellSelector = (visibleIndex: number): string => `.${COLUMN_HEADERS_CLASSES.headerRow} td[aria-colindex="${visibleIndex + 1}"]`;

export const isSameColumn = (column: Column, otherColumn: Column): boolean => (
  column === otherColumn || (
    isDefined(column.name)
    && column.name === otherColumn.name
    && column.index === otherColumn.index
  )
);
