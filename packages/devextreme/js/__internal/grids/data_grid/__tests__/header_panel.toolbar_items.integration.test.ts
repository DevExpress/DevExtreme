import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import Toolbar from '@js/ui/toolbar';
import { PREDEFINED_TOOLBAR_ITEM_ORDER } from '@ts/grids/data_grid/header_panel/const';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  type DataGridInstance,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';

const EXPECTED_ITEM_NAMES = [
  'groupPanel',
  'aiAssistantButton',
  'applyFilterButton',
  'addRowButton',
  'saveButton',
  'revertButton',
  'exportButton',
  'columnChooserButton',
  'searchPanel',
];

const getItemNames = (
  items: ToolbarItem[] | undefined,
): (string | undefined)[] => (items ?? []).map((item) => item.name);

const getRenderedItemNames = (instance: DataGridInstance): (string | undefined)[] => {
  const toolbarElement = instance.element().querySelector('.dx-datagrid-header-panel .dx-toolbar');
  const toolbar = Toolbar.getInstance(toolbarElement as Element) as Toolbar;

  return getItemNames(toolbar.option('items') as ToolbarItem[]);
};

const createGridWithAllItems = async (): Promise<{
  instance: DataGridInstance;
  getPreparedItemNames: () => (string | undefined)[];
}> => {
  let preparedItemNames: (string | undefined)[] = [];
  const options: DataGridProperties = {
    dataSource: [{ id: 1, name: 'Name 1' }],
    columns: ['id', 'name'],
    groupPanel: { visible: true },
    aiAssistant: { enabled: true, title: 'AI Assistant' },
    filterRow: { visible: true, applyFilter: 'onClick' },
    editing: { mode: 'batch', allowAdding: true, allowUpdating: true },
    export: { enabled: true },
    onExporting: jest.fn(),
    columnChooser: { enabled: true },
    searchPanel: { visible: true },
    onToolbarPreparing: (e) => {
      preparedItemNames = getItemNames(e.toolbarOptions.items as ToolbarItem[]);
    },
  };
  const { instance } = await createDataGrid(options);

  return {
    instance,
    getPreparedItemNames: () => preparedItemNames,
  };
};

describe('Header panel predefined toolbar items', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('should pass the predefined items to onToolbarPreparing in a fixed order', async () => {
    const { getPreparedItemNames } = await createGridWithAllItems();

    expect(getPreparedItemNames()).toEqual(EXPECTED_ITEM_NAMES);
  });

  it('should render the predefined items in the same order', async () => {
    const { instance } = await createGridWithAllItems();

    expect(getRenderedItemNames(instance)).toEqual(EXPECTED_ITEM_NAMES);
  });

  it('should list every predefined item, and only those, in the predefined toolbar item order', async () => {
    const { getPreparedItemNames } = await createGridWithAllItems();

    expect(new Set(getPreparedItemNames())).toEqual(new Set(PREDEFINED_TOOLBAR_ITEM_ORDER));
  });

  it.each([
    'export.enabled',
    'columnChooser.enabled',
    'groupPanel.visible',
  ])('should keep the order after %s is turned off and back on', async (optionName) => {
    const { instance, getPreparedItemNames } = await createGridWithAllItems();

    instance.option(optionName, false);
    jest.runAllTimers();
    instance.option(optionName, true);
    jest.runAllTimers();

    expect(getPreparedItemNames()).toEqual(EXPECTED_ITEM_NAMES);
    expect(getRenderedItemNames(instance)).toEqual(EXPECTED_ITEM_NAMES);
  });
});
