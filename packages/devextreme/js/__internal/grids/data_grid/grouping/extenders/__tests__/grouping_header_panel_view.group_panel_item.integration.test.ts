import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import devices from '@js/core/devices';
import type { InitializedEvent, Properties as DataGridProperties } from '@js/ui/data_grid';
import { trackToolbarPreparing } from '@ts/grids/grid_core/__tests__/__mock__/helpers/toolbar_preparing';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  type DataGridInstance,
  flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';

const DATA = [
  { id: 1, group: 'A', value: 10 },
  { id: 2, group: 'B', value: 20 },
];

const EMPTY_PANEL_TEXT = 'Drag a column here';

const createGrid = (
  options: DataGridProperties = {},
): ReturnType<typeof createDataGrid> => createDataGrid({
  dataSource: DATA,
  columns: [{ dataField: 'group', groupIndex: 0 }, 'value'],
  groupPanel: { visible: true, emptyPanelText: EMPTY_PANEL_TEXT },
  ...options,
});

const trackRenderCompleted = (): {
  onInitialized: (e: InitializedEvent) => void;
  getCount: () => number;
  resetCount: () => void;
} => {
  let count = 0;

  return {
    onInitialized: (e): void => {
      (e.component as DataGridInstance).getView('headerPanel').renderCompleted.add(() => {
        count += 1;
      });
    },
    getCount: (): number => count,
    resetCount: (): void => {
      count = 0;
    },
  };
};

// A DOM event, so that only a listener bound to the current group panel element handles it
const pressKey = async (element: HTMLElement, key: string): Promise<void> => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  await flushAsync();
};

describe('Group panel toolbar item', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('rendering', () => {
    it('should render the group panel in the before section and never move it to the overflow menu', async () => {
      const { component } = await createGrid();
      const groupPanel = component.getGroupPanel();

      expect(groupPanel.isShown()).toBe(true);
      expect(groupPanel.getLocation()).toBe('before');
      expect(groupPanel.canMoveToMenu()).toBe(false);
    });

    describe('when groupPanel.visible is \'auto\'', () => {
      afterEach(() => {
        jest.restoreAllMocks();
      });

      it.each([
        { deviceType: 'desktop', isShown: true },
        { deviceType: 'phone', isShown: false },
      ] as const)('should be shown: $isShown on $deviceType', async ({ deviceType, isShown }) => {
        const device = { ...devices.current(), deviceType };
        jest.spyOn(devices, 'current').mockImplementation(() => device);

        const { component } = await createGrid({ groupPanel: { visible: 'auto' } });

        expect(component.getGroupPanel().isShown()).toBe(isShown);
      });
    });
  });

  describe('when groupPanel options change at runtime', () => {
    it('should hide the group panel when groupPanel.visible is false and show it when it is true again', async () => {
      const { instance, component } = await createGrid();

      instance.option('groupPanel.visible', false);
      await flushAsync();

      expect(component.getGroupPanel().isShown()).toBe(false);

      instance.option('groupPanel.visible', true);
      await flushAsync();

      expect(component.getGroupPanel().isShown()).toBe(true);
    });

    it('should re-render the header panel when groupPanel.emptyPanelText or groupPanel.allowColumnDragging changes', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance, component } = await createGrid({
        columns: ['group', 'value'],
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('groupPanel.emptyPanelText', 'New text');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(component.getGroupPanel().getEmptyText()).toBe('New text');

      instance.option('groupPanel.allowColumnDragging', false);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(2);
      expect(component.getGroupPanel().getEmptyText()).toBeNull();
    });

    it('should apply the options set while the group panel is hidden once it is shown', async () => {
      const { instance, component } = await createGrid({
        columns: ['group', 'value'],
        groupPanel: { visible: false, allowColumnDragging: false },
      });

      instance.option('groupPanel.emptyPanelText', 'New text');
      instance.option('groupPanel.allowColumnDragging', true);
      await flushAsync();
      instance.option('groupPanel.visible', true);
      await flushAsync();

      expect(component.getGroupPanel().isShown()).toBe(true);
      expect(component.getGroupPanel().getEmptyText()).toBe('New text');
    });

    it('should update the empty text and re-render the header panel when an object with emptyPanelText is assigned', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance, component } = await createGrid({
        columns: ['group', 'value'],
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('groupPanel', { emptyPanelText: 'New text' });
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(component.getGroupPanel().getEmptyText()).toBe('New text');
    });
  });

  it('should fire header panel renderCompleted twice when groupPanel.emptyPanelText changes', async () => {
    const renderCompleted = trackRenderCompleted();
    const { instance } = await createGrid({ onInitialized: renderCompleted.onInitialized });
    renderCompleted.resetCount();

    instance.option('groupPanel.emptyPanelText', 'New text');
    await flushAsync();

    expect(renderCompleted.getCount()).toBe(2);
  });

  it('should keep group items draggable and ungroup a column on Delete after the header panel re-renders', async () => {
    const { instance, component } = await createGrid();

    instance.option('groupPanel.emptyPanelText', 'New text');
    await flushAsync();

    const groupPanel = component.getGroupPanel();

    expect(groupPanel.areItemsDraggable()).toBe(true);

    await pressKey(groupPanel.getItems()[0], 'Delete');

    expect(instance.columnOption('group', 'groupIndex')).toBeUndefined();
  });

  it('should keep group items draggable and ungroup a column on Delete after the group panel toolbar item is replaced by index', async () => {
    const { instance, component } = await createGrid({
      toolbar: { items: ['groupPanel'] },
    });

    instance.option('toolbar.items[0]', { name: 'groupPanel', location: 'before' });
    await flushAsync();

    const groupPanel = component.getGroupPanel();

    expect(groupPanel.areItemsDraggable()).toBe(true);

    await pressKey(groupPanel.getItems()[0], 'Delete');

    expect(instance.columnOption('group', 'groupIndex')).toBeUndefined();
  });

  describe('header panel re-render', () => {
    it.each([
      {
        change: 'groupPanel.emptyPanelText',
        act: (instance: DataGridInstance): void => {
          instance.option('groupPanel.emptyPanelText', 'New text');
        },
      },
      {
        change: 'groupPanel.allowColumnDragging',
        act: (instance: DataGridInstance): void => {
          instance.option('groupPanel.allowColumnDragging', false);
        },
      },
      {
        change: 'groupPanel object without visible',
        act: (instance: DataGridInstance): void => {
          instance.option('groupPanel', { emptyPanelText: 'New text' });
        },
      },
    ])('should not run onToolbarPreparing on a $change change while the group panel is hidden', async ({ act }) => {
      const toolbar = trackToolbarPreparing();
      const { instance } = await createGrid({
        groupPanel: { visible: false },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      act(instance);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });
  });
});
