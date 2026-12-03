import { describe, expect, it } from '@jest/globals';
import type { ProcessedItem } from '@ts/grids/grid_core/data_controller/types';

import { createIsSavedKey, findMovedRowKeys, getDistinctRowKeys } from '../moved_rows';

const row = (key: unknown, rowType = 'data'): ProcessedItem => ({ key, rowType } as ProcessedItem);

describe('getDistinctRowKeys', () => {
  it('should return the row keys', () => {
    expect(getDistinctRowKeys([row(1), row({ id: 2 })])).toEqual(['data,1', 'data,{"id":2}']);
  });

  it('should tell apart the rows of different types with the same key', () => {
    expect(getDistinctRowKeys([row(1, 'group'), row(1)])).toEqual(['group,1', 'data,1']);
  });

  it('should return undefined when rows share a key', () => {
    expect(getDistinctRowKeys([row(1), row(2), row(1)])).toBeUndefined();
  });

  it('should return undefined when a key can\'t be serialized to JSON', () => {
    expect(getDistinctRowKeys([row(1), row(BigInt(2))])).toBeUndefined();
  });
});

describe('createIsSavedKey', () => {
  it('should match the saved keys by value', () => {
    const isSavedKey = createIsSavedKey([{ id: 1 }, 2]);

    expect(isSavedKey({ id: 1 })).toBe(true);
    expect(isSavedKey(2)).toBe(true);
  });

  it('should not match other keys', () => {
    const isSavedKey = createIsSavedKey([{ id: 1 }, 2]);

    expect(isSavedKey({ id: 2 })).toBe(false);
    expect(isSavedKey(3)).toBe(false);
  });

  it('should match no key that can\'t be serialized to JSON', () => {
    const isSavedKey = createIsSavedKey([BigInt(1), 2]);

    expect(isSavedKey(BigInt(1))).toBe(false);
    expect(isSavedKey(2)).toBe(true);
  });
});

describe('findMovedRowKeys', () => {
  it('should report no rows when the rows keep their order', () => {
    expect(findMovedRowKeys(
      ['a', 'saved', 'b'],
      ['a', 'saved', 'b'],
      new Set(['saved']),
    )).toEqual(new Set());
  });

  it.each([
    { direction: 'down', newRowKeys: ['a', 'b', 'saved', 'c'] },
    { direction: 'up', newRowKeys: ['saved', 'a', 'b', 'c'] },
  ])('should report a saved row that moves $direction past another row', ({ newRowKeys }) => {
    expect(findMovedRowKeys(
      ['a', 'saved', 'b', 'c'],
      newRowKeys,
      new Set(['saved']),
    )).toEqual(new Set(['saved']));
  });

  it('should not report a saved row that a row inserted above it shifts', () => {
    expect(findMovedRowKeys(
      ['a', 'saved', 'b'],
      ['inserted', 'a', 'saved', 'b'],
      new Set(['saved']),
    )).toEqual(new Set());
  });

  it('should not report a saved row that a row removed above it shifts', () => {
    expect(findMovedRowKeys(
      ['removed', 'a', 'saved', 'b'],
      ['a', 'saved', 'b'],
      new Set(['saved']),
    )).toEqual(new Set());
  });

  it('should not report a saved row that another saved row moves past', () => {
    expect(findMovedRowKeys(
      ['a', 'saved1', 'saved2', 'b'],
      ['saved2', 'a', 'saved1', 'b'],
      new Set(['saved1', 'saved2']),
    )).toEqual(new Set(['saved2']));
  });

  it('should report saved rows that swap', () => {
    expect(findMovedRowKeys(
      ['a', 'saved1', 'saved2', 'b'],
      ['a', 'saved2', 'saved1', 'b'],
      new Set(['saved1', 'saved2']),
    )).toEqual(new Set(['saved1', 'saved2']));
  });

  it('should report every saved row whose order among the saved rows around it changes', () => {
    expect(findMovedRowKeys(
      ['a', 'saved1', 'saved2', 'saved3', 'b'],
      ['a', 'saved2', 'saved3', 'saved1', 'b'],
      new Set(['saved1', 'saved2', 'saved3']),
    )).toEqual(new Set(['saved1', 'saved2', 'saved3']));
  });

  it('should not report saved rows that keep their order when another saved row moves away from them', () => {
    expect(findMovedRowKeys(
      ['a', 'saved1', 'saved2', 'saved3', 'b'],
      ['a', 'saved2', 'saved3', 'b', 'saved1'],
      new Set(['saved1', 'saved2', 'saved3']),
    )).toEqual(new Set(['saved1']));
  });

  it('should not report saved rows that keep their order when another saved row moves in between them', () => {
    expect(findMovedRowKeys(
      ['a', 'saved1', 'saved2', 'b', 'saved3'],
      ['a', 'saved1', 'saved3', 'saved2', 'b'],
      new Set(['saved1', 'saved2', 'saved3']),
    )).toEqual(new Set(['saved3']));
  });

  it('should report a saved row that only the new rows have', () => {
    expect(findMovedRowKeys(
      ['a', 'tempKey', 'b'],
      ['a', 'newKey', 'b'],
      new Set(['newKey']),
    )).toEqual(new Set(['newKey']));
  });

  it('should not report a saved row that only the old rows have', () => {
    expect(findMovedRowKeys(
      ['a', 'saved', 'b'],
      ['a', 'b'],
      new Set(['saved']),
    )).toEqual(new Set());
  });
});
