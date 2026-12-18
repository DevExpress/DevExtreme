import { isDefined } from '@ts/core/utils/type';
import type {
  Column,
  ColumnOptionChange,
  ColumnsChanges,
} from '@ts/grids/grid_core/columns_controller/types';

import type { ProcessedItem } from '../data_controller/types';
import type { RawItemData } from '../data_source_adapter/types';
import { AI_COLUMN_NAME, AI_OPTION_NAMES_WITHOUT_REPAINT, CLASSES } from './const';

export const getAICommandColumnDefaultOptions = (): object => ({
  type: AI_COLUMN_NAME,
  command: AI_COLUMN_NAME,
  cssClass: CLASSES.aiColumn,
  fixed: false,
  encodeHtml: true,
  minWidth: 120,
});

export const getDataFromRowItems = (items: ProcessedItem[]): RawItemData[] => items
  .filter((row) => row.rowType === 'data')
  .map((row) => row.data);

export const reduceDataCachedKeys = (
  data: RawItemData[],
  cachedData: Record<PropertyKey, string>,
  getKey: (item: RawItemData) => PropertyKey,
): Record<PropertyKey, unknown> => {
  const newData: Record<PropertyKey, unknown> = { };
  for (const item of data) {
    const key = getKey(item);
    if (!(key in cachedData)) {
      newData[key] = item;
    }
  }

  return newData;
};

export const isKeyMissingInData = (
  data: RawItemData[],
  keyField: string | string[] | ((data: RawItemData) => unknown),
): boolean => {
  if (typeof keyField === 'function') {
    return data.some((item) => !isDefined(keyField(item)));
  }

  const keyFields = Array.isArray(keyField) ? keyField : [keyField];

  return data.some(
    (item) => keyFields.some((field) => !(field in item)),
  );
};

export const getAIColumnOptionChanges = (
  e: ColumnsChanges,
): ColumnOptionChange[] => (e.optionChanges ?? [])
  .filter(({ column }) => column.type === AI_COLUMN_NAME);

const isOptionNameWithoutRepaint = (optionName: string): boolean => AI_OPTION_NAMES_WITHOUT_REPAINT
  .some((name) => optionName === name || optionName.startsWith(`${name}.`));

export const isAIOptionChangeWithoutRepaint = (
  {
    changeTypes, optionNames, optionChanges = [], isReinitPending,
  }: ColumnsChanges,
): boolean => {
  if (isReinitPending) {
    return true;
  }

  const isOnlyAIOptionChanged = changeTypes.length === 1 && !!changeTypes.columns
    && optionNames.length === 1 && !!optionNames.ai;

  return isOnlyAIOptionChanged
    && optionChanges.length > 0
    && optionChanges.every(({ column, optionName }) => (
      column.type === AI_COLUMN_NAME && isOptionNameWithoutRepaint(optionName)
    ));
};

export const isAIColumnAutoMode = (column: Column): boolean => column.type === 'ai' && (!column.ai?.mode || column.ai.mode === 'auto');

export const isPopupOptions = (optionName: string, value: unknown): boolean => optionName.startsWith('ai.popup')
  || (optionName === 'ai' && isDefined((value as Record<string, unknown>)?.popup));

export const isEditorOptions = (optionName: string, value: unknown): boolean => optionName.startsWith('ai.editorOptions')
  || (optionName === 'ai' && isDefined((value as Record<string, unknown>)?.editorOptions));

export const isPromptOption = (optionName: string, value: unknown): boolean => optionName === 'ai.prompt'
  || (optionName === 'ai' && isDefined((value as Record<string, unknown>)?.prompt));

export const isRefreshOption = (optionName: string, value: unknown): boolean => {
  const refreshOptionNames = [
    'showHeaderMenu',
    'noDataText',
    'emptyText',
  ];
  const matchesName = refreshOptionNames.map((n) => `ai.${n}`).includes(optionName);
  if (matchesName) {
    return true;
  }
  if (optionName !== 'ai') {
    return false;
  }

  const valueKeys = Object.keys(value as Record<string, unknown>);
  return valueKeys.some((key) => refreshOptionNames.includes(key));
};

export const isAIColumnHeader = (
  column: Column,
  rowType = 'header',
): boolean => rowType === 'header' && column.type === AI_COLUMN_NAME;

export const isHeaderDropDownButtonVisible = (
  column: Column,
): boolean => column?.ai?.showHeaderMenu !== false;
