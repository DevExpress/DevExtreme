import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';
import type { Column } from '@ts/grids/grid_core/columns_controller/types';

import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';

const getColumnsController = async (
  options: DataGridProperties = {},
): Promise<ColumnsController> => {
  const { instance } = await createDataGrid({ dataSource: [], columns: [], ...options });

  return instance.getController('columns');
};

describe('band column spans', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  const getSpans = (
    columnsController: ColumnsController,
  ): Record<string, Pick<Column, 'colspan' | 'rowspan'>> => {
    const rowIndexes = [...Array(columnsController.getRowCount()).keys()];
    const columns = rowIndexes.flatMap((rowIndex) => columnsController.getVisibleColumns(rowIndex));

    return Object.fromEntries(
      columns.map(({
        command, dataField, caption, type, colspan, rowspan,
      }) => [String(command ? type : dataField ?? caption), { colspan, rowspan }]),
    );
  };

  it('should not set spans when there are no bands', async () => {
    const columnsController = await getColumnsController({ columns: ['a', 'b'] });

    expect(getSpans(columnsController)).toEqual({ a: {}, b: {} });
  });

  it('should span a band over its children and a plain column over all header rows', async () => {
    const columnsController = await getColumnsController({
      columns: ['a', { caption: 'Band', columns: ['b', 'c'] }],
    });

    expect(getSpans(columnsController)).toEqual({
      a: { rowspan: 2 },
      Band: { colspan: 2 },
      b: {},
      c: {},
    });
  });

  it('should skip the hidden columns', async () => {
    const columnsController = await getColumnsController({
      columns: [
        'a',
        { dataField: 'd', visible: false },
        { caption: 'Band', columns: ['b', { dataField: 'c', visible: false }] },
      ],
    });

    expect(getSpans(columnsController)).toEqual({
      a: { rowspan: 2 },
      Band: { colspan: 1 },
      b: {},
    });
  });

  it('should subtract the parent bands from the rowspan of a nested column', async () => {
    const columnsController = await getColumnsController({
      columns: ['a', {
        caption: 'Band',
        columns: ['b', { caption: 'Nested band', columns: ['c', 'd'] }],
      }],
    });

    expect(getSpans(columnsController)).toEqual({
      a: { rowspan: 3 },
      Band: { colspan: 3 },
      b: { rowspan: 2 },
      'Nested band': { colspan: 2 },
      c: {},
      d: {},
    });
  });

  it('should span a band without visible children over all header rows', async () => {
    const columnsController = await getColumnsController({
      columns: [
        { caption: 'Empty band', columns: [{ dataField: 'a', visible: false }] },
        { caption: 'Band', columns: ['b'] },
      ],
    });

    expect(getSpans(columnsController)).toEqual({
      'Empty band': { colspan: 0, rowspan: 2 },
      Band: { colspan: 1 },
      b: {},
    });
  });

  describe('when a column of a band is grouped', () => {
    it('should span the grouped column over all header rows', async () => {
      const columnsController = await getColumnsController({
        columns: ['a', { caption: 'Band', columns: [{ dataField: 'b', groupIndex: 0 }, 'c'] }],
      });

      expect(getSpans(columnsController)).toEqual({
        groupExpand: { rowspan: 2 },
        a: { rowspan: 2 },
        Band: { colspan: 1 },
        c: {},
      });
    });

    it('should keep the grouped column in the band when showWhenGrouped is set', async () => {
      const columnsController = await getColumnsController({
        columns: ['a', {
          caption: 'Band',
          columns: [{ dataField: 'b', groupIndex: 0, showWhenGrouped: true }, 'c'],
        }],
      });

      expect(getSpans(columnsController)).toEqual({
        groupExpand: { rowspan: 2 },
        a: { rowspan: 2 },
        Band: { colspan: 2 },
        b: {},
        c: {},
      });
    });
  });

  describe('when processing the command columns', () => {
    it('should span a command column over all header rows', async () => {
      const columnsController = await getColumnsController({
        selection: { mode: 'multiple', showCheckBoxesMode: 'always' },
        columns: ['a', { caption: 'Band', columns: ['b'] }],
      });

      expect(getSpans(columnsController).selection).toEqual({ rowspan: 2 });
    });

    it('should not subtract the parent bands from the rowspan of a command column in a band', async () => {
      const columnsController = await getColumnsController({
        editing: { mode: 'row', allowUpdating: true },
        columns: ['a', { caption: 'Band', columns: ['b', { type: 'buttons' }] }],
      });

      expect(getSpans(columnsController).buttons).toEqual({ rowspan: 2 });
    });
  });
});

describe('getColumnByPath', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  const getDataField = async (
    columns: DataGridProperties['columns'],
    path: string,
  ): Promise<string | undefined> => {
    const columnsController = await getColumnsController({ columns });

    return columnsController.getColumnByPath(path)?.dataField;
  };

  describe('when there are no band columns', () => {
    it('should return the column at the index', async () => {
      expect(await getDataField(['a', 'b', 'c'], 'columns[1]')).toBe('b');
    });

    it('should take the position in the columns, not the visible index', async () => {
      const columns = [{ dataField: 'a', visibleIndex: 1 }, { dataField: 'b', visibleIndex: 0 }];

      expect(await getDataField(columns, 'columns[0]')).toBe('a');
    });

    it('should return undefined for an index out of range', async () => {
      expect(await getDataField(['a', 'b'], 'columns[5]')).toBeUndefined();
    });
  });

  describe('when there are band columns', () => {
    const columns = ['a', { caption: 'Band', columns: ['b', 'c'] }, 'd'];

    it('should count only the top-level columns for the first index', async () => {
      expect(await getDataField(columns, 'columns[2]')).toBe('d');
    });

    it('should return a band child by the band index and the child index', async () => {
      expect(await getDataField(columns, 'columns[1].columns[1]')).toBe('c');
    });

    it('should return a child of a nested band', async () => {
      const nestedColumns = ['a', { caption: 'Outer', columns: ['b', { caption: 'Inner', columns: ['c', 'd'] }] }];

      expect(await getDataField(nestedColumns, 'columns[1].columns[1].columns[1]')).toBe('d');
    });

    it('should return undefined for a child index out of range', async () => {
      expect(await getDataField(columns, 'columns[1].columns[5]')).toBeUndefined();
    });
  });
});
