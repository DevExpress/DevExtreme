import { equalByValue } from '@js/core/utils/common';
import type { DeferredObj } from '@js/core/utils/deferred';
import type { DataController } from '@ts/grids/grid_core/data_controller/data_controller';
import type {
  DataChange,
  GeneratedItem,
  ItemProcessingOptions,
  ProcessedItem,
  RowIndexByKey,
  UpdateChange,
} from '@ts/grids/grid_core/data_controller/types';
import { getRowKey } from '@ts/grids/grid_core/data_controller/utils/row_changes';
import type { RawItemData } from '@ts/grids/grid_core/data_source_adapter/types';
import type { ModuleType, OptionChanged, RowKey } from '@ts/grids/grid_core/types';
import gridCoreUtils from '@ts/grids/grid_core/utils';

import { EDITING_EDITROWKEY_OPTION_NAME } from '../const';
import type { EditingController } from '../editing';
import { isCellModified } from '../editing_utils';
import type { EditingDataChange, EditingDataControllerExtension } from '../types';

// Keys JSON can't serialize (e.g. BigInt) can't be matched, so every row keeps its index
const serializeKeys = <T>(values: T[], serialize: (value: T) => string): string[] | undefined => {
  try {
    return values.map(serialize);
  } catch {
    return undefined;
  }
};

// Rows inserted or removed only shift the others, so just rows on both sides are reference points
const countKeptRowsBeforeAffectedRows = (
  rowKeys: string[],
  isAffected: boolean[],
  rowKeysOnOtherSide: Set<string>,
): Map<string, number> => {
  const counts = new Map<string, number>();
  let keptRowCount = 0;

  rowKeys.forEach((rowKey, index) => {
    if (isAffected[index]) {
      counts.set(rowKey, keptRowCount);
    } else if (rowKeysOnOtherSide.has(rowKey)) {
      keptRowCount += 1;
    }
  });

  return counts;
};

export const editingDataControllerExtender = <TBase extends ModuleType<DataController>>(
  Base: TBase,
): TBase & ModuleType<
  DataController & EditingDataControllerExtension
> => class EditingDataControllerExtender extends Base {
  public _editingController!: EditingController;

  private mergedSavedRowKeys?: RowKey[];

  public init(): void {
    this._editingController = this.getController('editing');
    super.init();
  }

  public reload(full?: boolean, repaintChangesOnly?: boolean): DeferredObj<unknown> {
    if (!repaintChangesOnly) {
      this._editingController.refresh();
    }

    return super.reload(full, repaintChangesOnly);
  }

  public repaintRows(
    rowIndexes: number | (number | undefined)[] | undefined,
    changesOnly?: boolean,
  ): void {
    if (this._editingController.isSaving()) {
      return;
    }

    super.repaintRows(rowIndexes, changesOnly);
  }

  private _updateEditRow(items: ProcessedItem[] | undefined): void {
    if (!items) {
      return;
    }

    const editRowKey = this.option(EDITING_EDITROWKEY_OPTION_NAME);
    const editRowIndex = gridCoreUtils.getIndexByKey(editRowKey, items);
    const editItem = items[editRowIndex];
    if (editItem) {
      editItem.isEditing = true;
      // @ts-expect-error form-based leakage
      this._updateEditItem?.(editItem);
    }
  }

  protected _updateItemsCore(change: DataChange): void {
    super._updateItemsCore(change);
    this._updateEditRow(this.items(true));
  }

  protected applyChangeUpdate(change: UpdateChange): void {
    this._updateEditRow(change.items);
    super.applyChangeUpdate(change);
  }

  protected applyChangesOnly(change: DataChange): void {
    this._updateEditRow(change.items);
    super.applyChangesOnly(change);
  }

  public updateItems(
    change: EditingDataChange = { changeType: 'refresh' },
    isDataChanged?: boolean,
  ): void {
    const savedRowKeys = this._editingController.getRefreshingSavedRowKeys()
      ?? this.mergedSavedRowKeys;

    if (savedRowKeys) {
      change.savedRowKeys ??= savedRowKeys;
    }

    super.updateItems(change, isDataChanged);
  }

  protected _endUpdateCore(): void {
    const savedRowKeys = this.changes.flatMap(
      (change: EditingDataChange) => change.savedRowKeys ?? [],
    );

    this.mergedSavedRowKeys = savedRowKeys.length ? savedRowKeys : undefined;

    try {
      super._endUpdateCore();
    } finally {
      this.mergedSavedRowKeys = undefined;
    }
  }

  protected applyChangeFull(change: EditingDataChange): void {
    const oldItems = this._items;

    super.applyChangeFull(change);

    if (change.savedRowKeys && oldItems.length) {
      this.correctRowIndicesAfterSave(oldItems, change.savedRowKeys);
    }
  }

  private correctRowIndicesAfterSave(oldItems: ProcessedItem[], savedRowKeys: RowKey[]): void {
    const newIndexByKey = this.indexRowsByKeyAfterSave(oldItems, savedRowKeys);

    if (newIndexByKey) {
      this.fireRowIndicesChanged(oldItems, newIndexByKey);
    }
  }

  // A row that moved past rows the save didn't affect keeps its index:
  // following a moved record is focusedRowEnabled's navigation
  private indexRowsByKeyAfterSave(
    oldItems: ProcessedItem[],
    savedRowKeys: RowKey[],
  ): RowIndexByKey | undefined {
    const oldRowKeys = serializeKeys(oldItems, getRowKey);
    const newRowKeys = serializeKeys(this._items, getRowKey);
    const savedKeys = serializeKeys(savedRowKeys, (key) => JSON.stringify(key));

    if (!oldRowKeys || !newRowKeys || !savedKeys) {
      return undefined;
    }

    const oldRowKeySet = new Set(oldRowKeys);
    const newRowKeySet = new Set(newRowKeys);

    // Rows that share a key can't be told apart, so every row keeps its index
    if (oldRowKeySet.size < oldRowKeys.length || newRowKeySet.size < newRowKeys.length) {
      return undefined;
    }

    const savedKeySet = new Set(savedKeys);
    const isSavedKey = (key: RowKey): boolean => savedKeySet.has(JSON.stringify(key));
    const isAffected = (item: ProcessedItem): boolean => this.isRowAffectedBySave(item, isSavedKey);
    const oldCounts = countKeptRowsBeforeAffectedRows(
      oldRowKeys,
      oldItems.map(isAffected),
      newRowKeySet,
    );
    const newCounts = countKeptRowsBeforeAffectedRows(
      newRowKeys,
      this._items.map(isAffected),
      oldRowKeySet,
    );
    const indexByKey: RowIndexByKey = {};

    newRowKeys.forEach((rowKey, index) => {
      const hasMoved = newCounts.has(rowKey) && newCounts.get(rowKey) !== oldCounts.get(rowKey);

      if (!hasMoved) {
        indexByKey[rowKey] = index;
      }
    });

    return indexByKey;
  }

  /**
   * @extended: TreeList's editing
   */
  public isRowAffectedBySave(
    item: ProcessedItem,
    isSavedKey: (key: RowKey) => boolean,
  ): boolean {
    return isSavedKey(item.key);
  }

  protected _processItems(items: RawItemData[], change: DataChange): ProcessedItem[] {
    const editingItems = this._editingController.processItems(items, change);
    return super._processItems(editingItems, change);
  }

  protected _processDataItem(
    generatedItem: GeneratedItem,
    options: ItemProcessingOptions,
  ): ProcessedItem {
    this._editingController.processDataItem(generatedItem, options);
    return super._processDataItem(generatedItem, options);
  }

  protected _processItem(dataItem: RawItemData, options: ItemProcessingOptions): ProcessedItem {
    const processedItem = super._processItem(dataItem, options);

    if (processedItem.isNewRow) {
      options.dataIndex -= 1;
      delete processedItem.dataIndex;
    }

    return processedItem;
  }

  protected isSameRowState(item1: ProcessedItem, item2: ProcessedItem): boolean {
    const compareFields = ['modified', 'isNewRow', 'removed', 'isEditing'] as const;

    if (compareFields.some((field) => item1[field] !== item2[field])) {
      return false;
    }

    return super.isSameRowState(item1, item2);
  }

  protected getChangedColumnIndices(
    oldItem: ProcessedItem,
    newItem: ProcessedItem,
    visibleRowIndex: number,
    isLiveUpdate?: boolean,
  ): number[] | undefined {
    if (oldItem.isNewRow !== newItem.isNewRow || oldItem.removed !== newItem.removed) {
      return undefined;
    }

    return super.getChangedColumnIndices(oldItem, newItem, visibleRowIndex, isLiveUpdate);
  }

  protected _isCellChanged(
    oldRow: ProcessedItem,
    newRow: ProcessedItem,
    visibleRowIndex: number,
    columnIndex: number,
    isLiveUpdate?: boolean,
  ): boolean {
    const cell = oldRow.cells?.[columnIndex];
    const isEditing = this._editingController
      && this._editingController.isEditCell(visibleRowIndex, columnIndex);

    if (isLiveUpdate && isEditing) {
      return false;
    }

    if (cell?.column && !cell.column.showEditorAlways && cell.isEditing !== isEditing) {
      return true;
    }

    if (isCellModified(oldRow, columnIndex) !== isCellModified(newRow, columnIndex)) {
      return true;
    }

    return super._isCellChanged(oldRow, newRow, visibleRowIndex, columnIndex, isLiveUpdate);
  }

  protected needToRefreshOnDataSourceChange(args?: OptionChanged): boolean {
    const value = args?.value;
    const isParasiteChange = Array.isArray(value)
      && value === args?.previousValue
      && this._editingController.isSaving();
    return !isParasiteChange;
  }

  protected _handleDataSourceChange(args: OptionChanged): boolean {
    const result = super._handleDataSourceChange(args);
    const dataSource = args.value;
    if (Array.isArray(dataSource)) {
      this._dropEditingStateForRemovedItems(dataSource);
    }
    return result;
  }

  private _dropEditingStateForRemovedItems(dataSource: RawItemData[]): void {
    const changes = this._editingController.getChanges();
    if (!changes.length) {
      return;
    }

    const dataSourceKeys = dataSource.map((item) => this.dataSourceController.keyOf(item));
    const survivingChanges = changes.filter(
      (change) => change.type === 'insert' || dataSourceKeys.some((key) => equalByValue(change.key, key)),
    );
    if (survivingChanges.length !== changes.length) {
      this.option('editing.changes', survivingChanges);
    }

    const editRowKey = this.option('editing.editRowKey');
    const isEditingNewRow = survivingChanges.some(
      (change) => change.type === 'insert' && equalByValue(editRowKey, change.key),
    );
    if (!isEditingNewRow && dataSourceKeys.every((key) => !equalByValue(editRowKey, key))) {
      this.option('editing.editRowKey', undefined);
    }
  }
};
