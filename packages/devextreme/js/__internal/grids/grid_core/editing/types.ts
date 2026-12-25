import type {
  DataChange, EditingBase, NewRowPosition, RowInsertedInfo,
} from '@js/common/grids';
import type { DxElement } from '@js/core/element';
import type { dxElementWrapper } from '@js/core/renderer';
import type { DeferredObj } from '@js/core/utils/deferred';
import type { StoreChange } from '@js/data/store';
import type { DxEvent } from '@js/events';
import type { Column as DataGridColumn, ColumnButton, ColumnButtonClickEvent } from '@js/ui/data_grid';
import type Form from '@js/ui/form';
import type {
  FormItemComponent, Item as FormItem, SimpleItem, SimpleItemTemplateData,
} from '@js/ui/form';
import type { Column, WithCellValueCalculator } from '@ts/grids/grid_core/columns_controller/types';

import type { DataChange as DataControllerChange, ProcessedItem } from '../data_controller/types';
import type { RawItemData } from '../data_source_adapter/types';
import type {
  InternalGrid, OptionChanged, OptionChangedFor, RowKey,
} from '../types';
import type {
  CellRenderOptions, ViewCellOptions, ViewDataChange, ViewRow, ViewRowEvent,
} from '../views/types';
import type {
  EDITING_CHANGES_OPTION_NAME, EDITING_EDITCOLUMNNAME_OPTION_NAME, INSERT_INDEX,
} from './const';
import type { EditingController } from './editing';

export interface EditCellOptions {
  rowIndex: number;
  columnIndex: number | string;
  oldColumnIndex?: number;
  oldRowIndex?: number;
}

export type EditCellResult = boolean | DeferredObj<unknown>;

export interface NormalizedEditCellOptions {
  item: ProcessedItem;
  oldColumn?: Column;
  column?: Column;
  columnIndex: number;
  oldRowIndex: number;
  rowIndex: number;
}

export type PrepareEditCellOptions = NormalizedEditCellOptions
  & Required<Pick<NormalizedEditCellOptions, 'column'>>;

export type EditColumnNameOptionChanged = Extract<
  OptionChanged,
  { fullName: typeof EDITING_EDITCOLUMNNAME_OPTION_NAME }
>;

export interface InsertInfo {
  [INSERT_INDEX]: number;
  parentKey?: RowKey;
}

export interface InternalEditData {
  key: RowKey;
  oldData?: RawItemData;
  insertInfo?: InsertInfo;
  error?: Error;
}

export interface EditActionOptions {
  row?: ProcessedItem;
}

export type AllowEditActionCallback = (
  options: { component: InternalGrid; row?: ProcessedItem },
) => boolean;

export type AllowEditActionValue = boolean | AllowEditActionCallback;

export type EditActions = 'allowAdding' | 'allowUpdating' | 'allowDeleting';

export interface EditingCellOptions {
  column: Column;
  rowType: string;
  isEditing?: boolean;
}

export type EditingButton = string | ColumnButton;

export interface EditingButtonTexts {
  save: string | undefined;
  cancel: string | undefined;
  edit: string | undefined;
  undelete: string | undefined;
  delete: string | undefined;
  add: string | undefined;
}

export interface EditFormColumnItem {
  column: WithCellValueCalculator<Column>;
  name?: string;
  dataField?: string;
  editorType?: FormItemComponent;
  editorOptions?: object;
  isCustomEditorType?: boolean;
}

export type EditFormItem = SimpleItem & {
  column?: Column;
  isCustomEditorType?: boolean;
};

export type EditFormDetailOptions = Partial<ViewCellOptions> & Pick<ViewCellOptions, 'rowType'>;

export interface EditFormOptions {
  validationGroup?: unknown;
  items: (FormItem | EditFormItem)[];
  formID: string;
  customizeItem: (item: EditFormItem) => void;
}

export interface OnSavingParams {
  cancel: boolean;
  promise: PromiseLike<void> | null;
  changes: EditingChange[];
}

export type OnSavingResult = { cancel: true; changes?: undefined } | OnSavingParams;

export interface EditFormItemNode {
  name?: string;
  dataField?: string;
  editorType?: FormItemComponent;
  items?: EditFormItemNode[];
  tabs?: EditFormItemNode[];
}

export type EditingChange = DataChange<RawItemData, RowKey>;

export type SavedRowInfo = Omit<RowInsertedInfo<EditingChange['data'], RowKey>, 'error'> & {
  error?: Error;
};

export type EditingColumn = Column
  & Pick<DataGridColumn, 'editCellTemplate'>
  & { buttons?: EditingButton[] };

export interface EditingViewRow extends ViewRow {
  removed?: boolean;
  modified?: boolean;
  modifiedValues?: unknown[];
}

export interface EditingCellRenderOptions extends CellRenderOptions {
  row: EditingViewRow;
}

export interface EditorCellOptions extends ViewCellOptions {
  column: EditingColumn;
  row?: ProcessedItem;
  setValue?: (value: unknown, text?: string) => void;
  isOnForm?: boolean;
  item?: EditFormColumnItem;
  id?: string;
}

export type EditorTemplate = (
  container: DxElement,
  options: EditorCellOptions,
  change?: ViewDataChange,
) => void;

export type EditingButtonCallback = (options: {
  component?: InternalGrid;
  row?: ProcessedItem;
  column: Column;
}) => boolean;

export type InternalColumnButtonClickEvent = ColumnButtonClickEvent & { event: DxEvent };

export type InternalColumnButton = Omit<ColumnButton, 'visible' | 'disabled' | 'onClick'> & {
  visible?: boolean | EditingButtonCallback;
  disabled?: boolean | EditingButtonCallback;
  onClick?: (e: InternalColumnButtonClickEvent) => void;
};

export interface EditingChangesOptionChanged {
  name: 'editing';
  fullName: typeof EDITING_CHANGES_OPTION_NAME;
  value: EditingChange[];
  previousValue: EditingChange[];
  handled: boolean;
}

export interface EditingStartOptions {
  data?: RawItemData;
  key?: RowKey;
  column?: Column;
  cancel: boolean;
}

export interface EditingActionParams {
  cancel: boolean | PromiseLike<boolean> | PromiseLike<void>;
  data?: RawItemData;
  newData?: RawItemData;
  oldData?: RawItemData;
  key?: RowKey;
}

export interface SaveResult {
  key: RowKey;
  result: unknown;
}

export interface ProcessedChanges {
  pendingSaves: DeferredObj<unknown>[];
  saveResults: SaveResult[];
  dataChanges: StoreChange[];
}

export type EditingOptions = EditingBase<RawItemData, RowKey> & {
  allowAdding?: AllowEditActionValue;
  allowUpdating?: AllowEditActionValue;
  allowDeleting?: AllowEditActionValue;
  newRowPosition?: NewRowPosition;
};

export type EditingChangeParams = Partial<EditingChange> & { oldData?: RawItemData };

export interface AddChangeOptions {
  row?: ProcessedItem;
  forceUpdateRow?: boolean;
}

export interface EditingModuleOptions {
  useLegacyColumnButtonTemplate?: boolean;
}

export type EditingDefaultOptions = { editing: EditingOptions } & EditingModuleOptions;

export type EditingModuleOptionChanged = OptionChanged | OptionChangedFor<EditingModuleOptions>;

export interface EditingRowsViewExtension {
  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  handleRowClickByEditing(e: ViewRowEvent): boolean;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  handleRowDblClickByEditing(e: ViewRowEvent): boolean;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  editCellPrepared($cell: dxElementWrapper): void;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  getColumnIndexByElementCore($element: dxElementWrapper): number | undefined;
}

export interface EditingDataControllerExtension {
  _editingController: EditingController;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  isRowAffectedBySave(item: ProcessedItem, isSavedKey: (key: RowKey) => boolean): boolean;
}

export interface EditingKeyboardNavigationControllerExtension {
  restoreElementFocus: (element: HTMLElement) => void;
}

export type EditingDataChange = DataControllerChange & {
  savedRowKeys?: RowKey[];
};

export interface CellBasedEditingControllerExtension {
  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  closeEditCell(isError?: boolean | null, withoutSaveEditData?: boolean): DeferredObj<unknown>;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  editCell(rowIndex: number, columnIndex: number | string): EditCellResult;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  beforeCloseEditCell(rowIndices: number[]): void;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  beforeEditCell(
    rowIndex: number,
    columnIndex: number,
    item: ProcessedItem,
  ): DeferredObj<boolean> | boolean;
}

export type CellBasedEditingController = EditingController & CellBasedEditingControllerExtension;

export interface FormBasedEditingControllerExtension {
  renderFormEditorTemplate: (
    detailCellOptions: EditFormDetailOptions,
    item: EditFormColumnItem,
    formTemplateOptions: SimpleItemTemplateData,
    container: dxElementWrapper,
    isReadOnly?: boolean,
  ) => EditorCellOptions;
  getEditForm: () => Form | null | undefined;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  getEditFormOptions(detailOptions: EditFormDetailOptions): EditFormOptions;
}

export type FormBasedEditingController = EditingController & FormBasedEditingControllerExtension;

export interface EditingFormBasedRowsViewExtension {
  _getEditFormEditorVisibleIndex: (
    $cells: dxElementWrapper | undefined,
    column: Column | undefined,
  ) => number;

  // eslint-disable-next-line @typescript-eslint/method-signature-style -- overridden by methods
  _formItemPrepared(cellOptions: EditorCellOptions, $container: dxElementWrapper): void;
}
