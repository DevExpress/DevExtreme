import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import {
  openHeaderContextMenu,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/context_menu';

import { afterTest, beforeTest, createTreeList } from './__mock__/helpers/utils';

describe('"Column width" context menu item', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('should be shown, and disabled for the last column in nextColumn mode', async () => {
    const { instance } = await createTreeList({
      dataSource: [{ id: 1, a: 'a', b: 'b' }],
      allowColumnResizing: true,
      columnResizingMode: 'nextColumn',
      columns: ['a', 'b'],
    });
    const getItem = (caption: string): unknown => openHeaderContextMenu(instance, caption)
      .find(({ name }) => name === 'columnWidth');

    expect(getItem('A')).toMatchObject({ disabled: false });
    expect(getItem('B')).toMatchObject({ disabled: true });
  });
});
