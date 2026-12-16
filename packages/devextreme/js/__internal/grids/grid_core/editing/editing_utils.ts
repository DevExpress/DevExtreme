import type { GridsEditMode } from '@js/common/grids';
import Guid from '@js/core/guid';
import type { dxElementWrapper } from '@js/core/renderer';
import type { DeferredObj } from '@js/core/utils/deferred';
import { isObject } from '@js/core/utils/type';
import type { FormItemComponent } from '@js/ui/form';
import type { EditingTexts } from '@js/ui/tree_list';
import { data } from '@ts/core/element_data';
import { WIDGET_CLASS } from '@ts/core/widget/widget';
import type Validator from '@ts/ui/validator';

import type { ProcessedItem } from '../data_controller/types';
import type { InternalGrid, RowKey } from '../types';
import {
  CELL_BASED_MODES,
  EDIT_BUTTONS_OPTION_NAMES,
  FORM_BASED_MODES,
  GUID_LENGTH,
  NEW_ROW_TEMP_KEY_PREFIX,
  ROW_BASED_MODES,
} from './const';
import type {
  EditFormColumnItem,
  EditFormItemNode,
  EditingButton,
  EditingButtonTexts,
  EditingCellOptions,
} from './types';

export const isCellBasedEditMode = (
  editMode: GridsEditMode,
): boolean => CELL_BASED_MODES.includes(editMode);

export const isRowBasedEditMode = (
  editMode: GridsEditMode,
): boolean => ROW_BASED_MODES.includes(editMode);

export const isFormBasedEditMode = (
  editMode: GridsEditMode,
): boolean => FORM_BASED_MODES.includes(editMode);

export const createFailureHandler = (
  deferred: DeferredObj<unknown>,
): ((arg: unknown) => void) => (arg: unknown): void => {
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- any rejection reason
  const error = arg instanceof Error ? arg : new Error((arg ? String(arg) : '') || 'Unknown error');
  deferred.reject(error);
};

export const isEditingCell = (
  isEditRow: boolean,
  cellOptions: EditingCellOptions,
): boolean => Boolean(cellOptions.isEditing)
  || (isEditRow && Boolean(cellOptions.column.allowEditing));

export const isEditingOrShowEditorAlwaysDataCell = (
  isEditRow: boolean,
  cellOptions: EditingCellOptions,
): boolean => {
  const isCommandCell = Boolean(cellOptions.column.command);
  const isEditing = isEditingCell(isEditRow, cellOptions);
  const isEditorCell = !isCommandCell
    && (isEditing || Boolean(cellOptions.column.showEditorAlways));
  return cellOptions.rowType === 'data' && isEditorCell;
};

export const getEditingTexts = (
  options: { component: InternalGrid },
): EditingButtonTexts => {
  const editingTexts: EditingTexts = options.component.option('editing.texts') ?? {};

  return {
    save: editingTexts.saveRowChanges,
    cancel: editingTexts.cancelRowChanges,
    edit: editingTexts.editRow,
    undelete: editingTexts.undeleteRow,
    delete: editingTexts.deleteRow,
    add: editingTexts.addRowToNode,
  };
};

const isOptionAffected = (fullName: string, value: unknown, optionName: string): boolean => {
  if (fullName === optionName) {
    return true;
  }

  if (!optionName.startsWith(`${fullName}.`)) {
    return false;
  }

  const [key] = optionName.slice(fullName.length + 1).split('.');

  return !isObject(value) || key in value;
};

export const isEditButtonsOption = (
  fullName: string,
  value: unknown,
): boolean => EDIT_BUTTONS_OPTION_NAMES.some(
  (optionName) => isOptionAffected(fullName, value, optionName),
);

export const generateNewRowTempKey = (): string => `${NEW_ROW_TEMP_KEY_PREFIX}${new Guid()}`;

export const isNewRowTempKey = (key: RowKey): boolean => typeof key === 'string'
    && key.startsWith(NEW_ROW_TEMP_KEY_PREFIX)
    && key.length === NEW_ROW_TEMP_KEY_PREFIX.length + GUID_LENGTH;

export function getButtonName(button: string): string;
export function getButtonName(button: EditingButton): string | undefined;
export function getButtonName(button: EditingButton): string | undefined {
  return isObject(button) ? button.name : button;
}

export const getButtonIndex = (
  buttons: EditingButton[],
  name: string,
): number => buttons.findIndex((button) => getButtonName(button) === name);

export function isEditable($element: dxElementWrapper | undefined): boolean {
  if (!$element) {
    return false;
  }

  return $element.is('input') || $element.is('textarea');
}

export const getEditorValidator = ($container: dxElementWrapper): Validator | undefined => {
  const editorElement = $container.find(`.${WIDGET_CLASS}`).get(0);

  return editorElement ? data<Validator | undefined>(editorElement, 'dxValidator') : undefined;
};

export const getEditorType = (item: EditFormColumnItem): FormItemComponent | undefined => {
  const { column } = item;

  return item.isCustomEditorType ? item.editorType : column.formItem?.editorType;
};

export const forEachFormItems = (
  items: EditFormItemNode[],
  callBack: (item: EditFormItemNode) => void,
): void => {
  items.forEach((item) => {
    const childItems = item.items ?? item.tabs;

    if (childItems) {
      forEachFormItems(childItems, callBack);
    } else {
      callBack(item);
    }
  });
};

export const isCellModified = (
  row: ProcessedItem,
  columnIndex: number,
): boolean => row.modifiedValues?.[columnIndex] !== undefined;
