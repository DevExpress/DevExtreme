import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import Toolbar from '@js/ui/toolbar';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';

import {
  afterTest, beforeTest, createTreeList, type TreeListInstance,
} from './__mock__/helpers/utils';

const getRenderedItems = (instance: TreeListInstance): ToolbarItem[] => {
  const toolbarElement = instance.element().querySelector('.dx-treelist-header-panel .dx-toolbar');
  const toolbar = Toolbar.getInstance(toolbarElement as Element) as Toolbar;

  return toolbar.option('items') as ToolbarItem[];
};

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

  it.each([
    'exportButton',
    'groupPanel',
  ])('should show a custom item named %s, which is not a TreeList predefined item', async (name) => {
    const { instance } = await createTreeList({
      dataSource: [{ id: 1, parentId: 0, name: 'Name 1' }],
      columns: ['id', 'name'],
      toolbar: {
        items: [{
          name, widget: 'dxButton', options: { text: 'Custom' }, visible: true,
        }],
      },
    });
    const [item] = getRenderedItems(instance);

    expect(item).toMatchObject({ name, visible: true });
  });

  it('should show a custom item named exportButton when it replaces a toolbar item by index', async () => {
    const { instance } = await createTreeList({
      dataSource: [{ id: 1, parentId: 0, name: 'Name 1' }],
      columns: ['id', 'name'],
      toolbar: {
        items: [{ name: 'customItem', widget: 'dxButton', options: { text: 'Custom' } }],
      },
    });

    instance.option('toolbar.items[0]', {
      name: 'exportButton', widget: 'dxButton', options: { text: 'Custom' }, visible: true,
    });
    jest.runAllTimers();

    const [item] = getRenderedItems(instance);

    expect(item).toMatchObject({ name: 'exportButton', visible: true });
  });
});
