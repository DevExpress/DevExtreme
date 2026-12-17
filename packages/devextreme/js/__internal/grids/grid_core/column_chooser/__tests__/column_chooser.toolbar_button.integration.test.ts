import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import { ACTIVE_STATE_CLASS } from '@ts/core/widget/widget';
import eventsEngine from '@ts/events/core/events_engine';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  type DataGridInstance,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';

const BUTTON_NAME = 'columnChooserButton';

const SELECTORS = {
  button: '.dx-datagrid-column-chooser-button',
  exportButton: '.dx-datagrid-export-button',
  searchPanel: '.dx-datagrid-search-panel',
  headerPanel: '.dx-datagrid-header-panel',
  toolbarItem: '.dx-toolbar-item',
  afterItems: '.dx-toolbar-after > .dx-toolbar-item',
  hidden: '.dx-hidden',
};

const getButton = (
  instance: DataGridInstance,
): HTMLElement | null => instance.element().querySelector(SELECTORS.button);

const isButtonShown = (instance: DataGridInstance): boolean => {
  const button = getButton(instance);

  return !!button && !button.closest(SELECTORS.hidden);
};

const isButtonPressed = (
  instance: DataGridInstance,
): boolean => !!getButton(instance)?.classList.contains(ACTIVE_STATE_CLASS);

const isHeaderPanelShown = (instance: DataGridInstance): boolean => {
  const headerPanel = instance.element().querySelector(SELECTORS.headerPanel);

  return !!headerPanel && !headerPanel.closest(SELECTORS.hidden);
};

const getAfterItemIndex = (instance: DataGridInstance, selector: string): number => Array
  .from(instance.element().querySelectorAll(SELECTORS.afterItems))
  .findIndex((item) => item.querySelector(selector) !== null);

const findButtonItem = (
  items: ToolbarItem[] | undefined,
): ToolbarItem | undefined => items?.find((item) => item.name === BUTTON_NAME);

describe('Column chooser toolbar button', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  describe('rendering', () => {
    it('should show the button between the export button and the search panel when columnChooser.enabled is true', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
        export: { enabled: true },
        searchPanel: { visible: true },
        onExporting: jest.fn(),
      });

      const exportIndex = getAfterItemIndex(instance, SELECTORS.exportButton);
      const buttonIndex = getAfterItemIndex(instance, SELECTORS.button);
      const searchIndex = getAfterItemIndex(instance, SELECTORS.searchPanel);

      expect(exportIndex).toBeGreaterThan(-1);
      expect(buttonIndex).toBe(exportIndex + 1);
      expect(searchIndex).toBe(buttonIndex + 1);
    });

    it('should not show the button or the header panel when columnChooser.enabled is false', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: false },
      });

      expect(isButtonShown(instance)).toBe(false);
      expect(isHeaderPanelShown(instance)).toBe(false);
    });

    it('should not show the button or the header panel when columnChooser is not set', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      expect(isButtonShown(instance)).toBe(false);
      expect(isHeaderPanelShown(instance)).toBe(false);
    });

    it('should render the button with the title as the hint, the column chooser icon and aria-haspopup', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
      });

      const button = getButton(instance);

      expect(button?.classList.contains('dx-datagrid-toolbar-button')).toBe(true);
      expect(button?.getAttribute('title')).toBe('Pick columns');
      expect(button?.getAttribute('aria-haspopup')).toBe('dialog');
      expect(button?.querySelector('.dx-icon-column-chooser')).not.toBeNull();
    });

    it('should give the button the title as its text, shown in the overflow menu only', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
      });

      const button = getButton(instance);

      expect(button?.querySelector('.dx-button-text')?.textContent).toBe('Pick columns');
      expect(button?.closest(SELECTORS.toolbarItem)?.classList.contains('dx-toolbar-text-auto-hide')).toBe(true);
    });
  });

  describe('click', () => {
    it('should open the column chooser', async () => {
      const { instance, component } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
      });

      eventsEngine.trigger(getButton(instance), 'dxclick');
      jest.runAllTimers();

      expect(component.getColumnChooser().isVisible()).toBe(true);
    });
  });

  describe('pressed state', () => {
    const createGrid = (): ReturnType<typeof createDataGrid> => createDataGrid({
      dataSource: [{ id: 1 }],
      columnChooser: { enabled: true },
    });

    it('should not be pressed before the column chooser is shown', async () => {
      const { instance } = await createGrid();

      expect(isButtonPressed(instance)).toBe(false);
    });

    it('should be pressed after a click opens the column chooser', async () => {
      const { instance, component } = await createGrid();

      eventsEngine.trigger(getButton(instance), 'dxclick');
      jest.runAllTimers();

      expect(component.getColumnChooser().isVisible()).toBe(true);
      expect(isButtonPressed(instance)).toBe(true);
    });

    it('should hide the column chooser and be released after a second click', async () => {
      const { instance, component } = await createGrid();

      eventsEngine.trigger(getButton(instance), 'dxclick');
      jest.runAllTimers();
      eventsEngine.trigger(getButton(instance), 'dxclick');
      jest.runAllTimers();

      expect(component.getColumnChooser().isVisible()).toBe(false);
      expect(isButtonPressed(instance)).toBe(false);
    });

    it('should follow showColumnChooser and hideColumnChooser', async () => {
      const { instance } = await createGrid();

      instance.showColumnChooser();
      jest.runAllTimers();

      expect(isButtonPressed(instance)).toBe(true);

      instance.hideColumnChooser();
      jest.runAllTimers();

      expect(isButtonPressed(instance)).toBe(false);
    });

    it('should stay pressed when another feature re-renders the toolbar while the column chooser is open', async () => {
      const { instance } = await createGrid();

      instance.showColumnChooser();
      jest.runAllTimers();
      instance.option('searchPanel.visible', true);
      jest.runAllTimers();

      expect(isButtonPressed(instance)).toBe(true);
    });
  });

  describe('optionChanged', () => {
    it('should show the button when columnChooser.enabled changes to true', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: false },
      });

      instance.option('columnChooser.enabled', true);
      jest.runAllTimers();

      expect(isButtonShown(instance)).toBe(true);
      expect(isHeaderPanelShown(instance)).toBe(true);
    });

    it('should hide the button and the header panel when columnChooser.enabled changes to false', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
      });

      instance.option('columnChooser.enabled', false);
      jest.runAllTimers();

      expect(isButtonShown(instance)).toBe(false);
      expect(isHeaderPanelShown(instance)).toBe(false);
    });

    it('should show the button when a columnChooser object with enabled: true is assigned', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: false },
      });

      instance.option('columnChooser', { enabled: true });
      jest.runAllTimers();

      expect(isButtonShown(instance)).toBe(true);
    });

    it('should hide the button when a columnChooser object with enabled: false is assigned', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
      });

      instance.option('columnChooser', { enabled: false });
      jest.runAllTimers();

      expect(isButtonShown(instance)).toBe(false);
    });

    it('should hide the button when columnChooser is set to undefined', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
      });

      instance.option('columnChooser', undefined);
      jest.runAllTimers();

      expect(isButtonShown(instance)).toBe(false);
    });

    it('should update the hint and the text when columnChooser.title changes', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
      });

      instance.option('columnChooser.title', 'New title');
      jest.runAllTimers();

      const button = getButton(instance);

      expect(button?.getAttribute('title')).toBe('New title');
      expect(button?.querySelector('.dx-button-text')?.textContent).toBe('New title');
    });

    it('should update the hint and the text when a columnChooser object with title is assigned', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
      });

      instance.option('columnChooser', { title: 'New title' });
      jest.runAllTimers();

      const button = getButton(instance);

      expect(button?.getAttribute('title')).toBe('New title');
      expect(button?.querySelector('.dx-button-text')?.textContent).toBe('New title');
    });

    it('should use the title set while the button was hidden when columnChooser.enabled changes to true', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: false, title: 'Pick columns' },
      });

      instance.option('columnChooser.title', 'New title');
      jest.runAllTimers();
      instance.option('columnChooser.enabled', true);
      jest.runAllTimers();

      expect(getButton(instance)?.getAttribute('title')).toBe('New title');
    });

    it('should keep the onToolbarPreparing changes to the button when columnChooser.title changes', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
        onToolbarPreparing: (e) => {
          const button = findButtonItem(e.toolbarOptions.items as ToolbarItem[]);

          if (button) {
            button.location = 'before';
          }
        },
      });

      instance.option('columnChooser.title', 'New title');
      jest.runAllTimers();

      const button = getButton(instance);

      expect(button?.closest('.dx-toolbar-before')).not.toBeNull();
      expect(button?.getAttribute('title')).toBe('New title');
    });
  });

  describe('toolbar.items', () => {
    it('should show the button listed by name when columnChooser.enabled is true', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
        toolbar: { items: [BUTTON_NAME] },
      });

      expect(isButtonShown(instance)).toBe(true);
    });

    it('should keep a hidden item for the listed name when columnChooser.enabled is false', async () => {
      let preparedItems: ToolbarItem[] = [];
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: false },
        toolbar: { items: [BUTTON_NAME] },
        onToolbarPreparing: (e) => {
          preparedItems = e.toolbarOptions.items as ToolbarItem[];
        },
      });

      expect(isButtonShown(instance)).toBe(false);
      expect(preparedItems).toEqual([
        expect.objectContaining({ name: BUTTON_NAME, visible: false }),
      ]);
    });

    it('should apply the options given for the button by name', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true },
        toolbar: { items: [{ name: BUTTON_NAME, location: 'before' }] },
      });

      expect(getButton(instance)?.closest('.dx-toolbar-before')).not.toBeNull();
    });
  });

  describe('onToolbarPreparing', () => {
    it('should pass the button by name and apply the changes made to it', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser: { enabled: true, title: 'Pick columns' },
        onToolbarPreparing: (e) => {
          const button = findButtonItem(e.toolbarOptions.items as ToolbarItem[]);

          if (button) {
            button.options = { ...button.options, hint: 'Custom hint' };
          }
        },
      });

      expect(getButton(instance)?.getAttribute('title')).toBe('Custom hint');
    });
  });

  describe('header panel re-render', () => {
    const createGrid = async (
      columnChooser: DataGridProperties['columnChooser'],
    ): Promise<{ instance: DataGridInstance; getCallCount: () => number }> => {
      let callCount = 0;
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        columnChooser,
        onToolbarPreparing: () => {
          callCount += 1;
        },
      });

      return { instance, getCallCount: () => callCount };
    };

    it.each([
      ['mode', 'select'],
      ['width', 300],
      ['height', 300],
      ['emptyPanelText', 'Nothing to show'],
      ['sortOrder', 'asc'],
      ['search.enabled', true],
      ['selection.allowSelectAll', true],
    ])('should not re-render the header panel when columnChooser.%s changes', async (subOptionName, value) => {
      const { instance, getCallCount } = await createGrid({ enabled: true });
      const callCountBeforeChange = getCallCount();

      instance.option(`columnChooser.${subOptionName}`, value);
      jest.runAllTimers();

      expect(getCallCount()).toBe(callCountBeforeChange);
    });

    it('should not re-render the header panel when a columnChooser object without enabled or title is assigned', async () => {
      const { instance, getCallCount } = await createGrid({ enabled: true });
      const callCountBeforeChange = getCallCount();

      instance.option('columnChooser', { mode: 'select' });
      jest.runAllTimers();

      expect(getCallCount()).toBe(callCountBeforeChange);
    });

    it('should not re-render the header panel when columnChooser.title changes while the button is hidden', async () => {
      const { instance, getCallCount } = await createGrid({ enabled: false });
      const callCountBeforeChange = getCallCount();

      instance.option('columnChooser.title', 'New title');
      jest.runAllTimers();

      expect(getCallCount()).toBe(callCountBeforeChange);
    });
  });
});
