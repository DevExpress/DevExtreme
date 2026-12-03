import type { ProcessedItem } from '@ts/grids/grid_core/data_controller/types';
import { getRowKey } from '@ts/grids/grid_core/data_controller/utils/row_changes';
import type { RowKey } from '@ts/grids/grid_core/m_types';

// Rows whose keys JSON can't serialize (e.g. BigInt) or repeat can't be told apart
export const getDistinctRowKeys = (items: ProcessedItem[]): string[] | undefined => {
  try {
    const rowKeys = items.map(getRowKey);

    return new Set(rowKeys).size === rowKeys.length ? rowKeys : undefined;
  } catch {
    return undefined;
  }
};

const serializeKey = (key: RowKey): string | undefined => {
  try {
    return JSON.stringify(key);
  } catch {
    return undefined;
  }
};

// A key JSON can't serialize matches no saved key
export const createIsSavedKey = (savedRowKeys: RowKey[]): (key: RowKey) => boolean => {
  const savedKeys = new Set(savedRowKeys.map(serializeKey));

  savedKeys.delete(undefined);

  return (key: RowKey): boolean => savedKeys.has(serializeKey(key));
};

const countAnchorRowsBefore = (
  rowKeys: string[],
  affectedRowKeys: Set<string>,
  isAnchorRow: (rowKey: string) => boolean,
): Map<string, number> => {
  const counts = new Map<string, number>();
  let anchorRowCount = 0;

  rowKeys.forEach((rowKey) => {
    if (affectedRowKeys.has(rowKey)) {
      counts.set(rowKey, anchorRowCount);
    } else if (isAnchorRow(rowKey)) {
      anchorRowCount += 1;
    }
  });

  return counts;
};

export const findMovedRowKeys = (
  oldRowKeys: string[],
  newRowKeys: string[],
  affectedRowKeys: Set<string>,
): Set<string> => {
  const oldRowKeySet = new Set(oldRowKeys);
  const newRowKeySet = new Set(newRowKeys);
  // Saved rows may move themselves; inserted and removed rows only shift the others
  const isAnchorRow = (rowKey: string): boolean => !affectedRowKeys.has(rowKey)
    && oldRowKeySet.has(rowKey) && newRowKeySet.has(rowKey);

  const oldAnchorCounts = countAnchorRowsBefore(oldRowKeys, affectedRowKeys, isAnchorRow);
  const newAnchorCounts = countAnchorRowsBefore(newRowKeys, affectedRowKeys, isAnchorRow);
  const staysBetweenSameAnchors = (rowKey: string): boolean => oldAnchorCounts.has(rowKey)
    && oldAnchorCounts.get(rowKey) === newAnchorCounts.get(rowKey);

  const movedRowKeys = new Set(
    [...newAnchorCounts.keys()].filter((rowKey) => !staysBetweenSameAnchors(rowKey)),
  );
  // Rows that swap pass no anchor row
  const oldOrder = oldRowKeys.filter(staysBetweenSameAnchors);
  const newOrder = newRowKeys.filter(staysBetweenSameAnchors);

  newOrder.forEach((rowKey, index) => {
    if (oldOrder[index] !== rowKey) {
      movedRowKeys.add(rowKey);
    }
  });

  return movedRowKeys;
};
