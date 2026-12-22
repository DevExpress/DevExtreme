import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import eventsEngine from '@ts/events/core/events_engine';
import { flushAsync } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  getKeyboardNavigationController,
  triggerKeyDown,
  triggerPointerDown,
} from '@ts/grids/grid_core/keyboard_navigation/__tests__/helpers/utils';

import {
  afterTest,
  beforeTest,
  createTreeList,
} from '../../__tests__/__mock__/helpers/utils';

const DATA = [
  {
    id: 1, parentId: 0, name: 'Parent', note: 'A',
  },
  {
    id: 2, parentId: 1, name: 'Child', note: 'B',
  },
];

describe('TreeList cell-based editing', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('should close the cell on a click on the expand icon of the edited row', async () => {
    const { $container, instance } = await createTreeList({
      dataSource: DATA,
      columns: ['name', 'note'],
      editing: {
        mode: 'cell',
        allowUpdating: true,
      },
    });
    instance.editCell(0, 'note');
    await flushAsync();
    const expandIcon = $container.find('.dx-data-row').eq(0).find('.dx-treelist-icon-container').get(0);

    eventsEngine.trigger(expandIcon, 'dxpointerdown');
    eventsEngine.trigger(expandIcon, 'dxpointerup');
    eventsEngine.trigger(expandIcon, 'dxclick');
    await flushAsync();

    expect(instance.option('editing.editColumnName')).toBeUndefined();
  });

  it('should focus the read-only next row\'s first cell when Tab saves a new row that moves (T1338844)', async () => {
    const { instance } = await createTreeList({
      dataSource: DATA.map((item) => ({ ...item })),
      columns: ['name', 'note'],
      editing: {
        mode: 'cell',
        allowAdding: true,
        allowUpdating: (e): boolean => !!e.row?.isNewRow,
      },
    });

    await instance.addRow();
    await flushAsync();
    instance.editCell(0, 'note');
    jest.runAllTimers();
    instance.cellValue(0, 'note', 'New note');

    triggerKeyDown(instance, 'tab', instance.getCellElement(0, 'note')?.querySelector('input'));
    await flushAsync();
    jest.runAllTimers();

    expect(instance.getKeyByRowIndex(0)).toBe(1);
    expect(instance.option('editing.editRowKey')).toBeUndefined();
    expect(instance.getCellElement(0, 'name')?.contains(document.activeElement)).toBe(true);
  });

  it('should keep the focused cell\'s position when a batch save moves the parent of its row (T1338844)', async () => {
    const { instance } = await createTreeList({
      dataSource: [
        { id: 1, parentId: 0, name: 'A' },
        { id: 11, parentId: 1, name: 'a1' },
        { id: 2, parentId: 0, name: 'B' },
        { id: 21, parentId: 2, name: 'b1' },
      ],
      autoExpandAll: true,
      columns: [{ dataField: 'name', sortOrder: 'asc' }],
      editing: { mode: 'batch', allowUpdating: true, startEditAction: 'dblClick' },
    });

    triggerPointerDown(instance.getCellElement(1, 0) as HTMLElement);
    jest.runAllTimers();
    instance.cellValue(0, 0, 'Z');
    instance.saveEditData().catch(() => {});
    await flushAsync();

    expect(instance.getRowIndexByKey(11)).toBe(3);
    expect(getKeyboardNavigationController(instance)._focusedCellPosition)
      .toEqual({ rowIndex: 1, columnIndex: 0 });
  });

  it('should save a row when the root key can\'t be serialized to JSON (T1338844)', async () => {
    const { instance } = await createTreeList({
      dataSource: [
        { id: 1, parentId: BigInt(0), name: 'A' },
        { id: 2, parentId: BigInt(0), name: 'B' },
      ],
      rootValue: BigInt(0),
      columns: ['name'],
      editing: { mode: 'batch', allowUpdating: true, startEditAction: 'dblClick' },
    });

    instance.cellValue(0, 'name', 'Changed item');
    instance.saveEditData().catch(() => {});
    await flushAsync();

    expect(instance.hasEditData()).toBe(false);
    expect(instance.cellValue(0, 'name')).toBe('Changed item');
  });
});
