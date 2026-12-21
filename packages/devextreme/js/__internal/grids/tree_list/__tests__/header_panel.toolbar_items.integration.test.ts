import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';

import { afterTest, beforeTest, createTreeList } from './__mock__/helpers/utils';

describe('TreeList header panel predefined toolbar items', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  it('should pass the predefined items to onToolbarPreparing in a fixed order', async () => {
    let preparedItemNames: (string | undefined)[] = [];

    await createTreeList({
      dataSource: [{ id: 1, parentId: 0, name: 'Name 1' }],
      columns: ['id', 'name'],
      aiAssistant: { enabled: true, title: 'AI Assistant' },
      filterRow: { visible: true, applyFilter: 'onClick' },
      editing: { mode: 'batch', allowAdding: true, allowUpdating: true },
      columnChooser: { enabled: true },
      searchPanel: { visible: true },
      onToolbarPreparing: (e) => {
        preparedItemNames = (e.toolbarOptions.items as ToolbarItem[]).map((item) => item.name);
      },
    });

    expect(preparedItemNames).toEqual([
      'aiAssistantButton',
      'applyFilterButton',
      'addRowButton',
      'saveButton',
      'revertButton',
      'columnChooserButton',
      'searchPanel',
    ]);
  });
});
