import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import { CustomStore } from '@js/common/data';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import { Deferred } from '@js/core/utils/deferred';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import eventsEngine from '@ts/events/core/events_engine';
import type { DataGridInstance } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';

import type { NAV_KEYS } from './helpers/const';
import {
  getKeyboardNavigationController,
  triggerKeyDown,
  triggerPointerDown,
} from './helpers/utils';

type KeyboardNavKey = keyof typeof NAV_KEYS;
type SelectionMode = 'single' | 'multiple' | 'none';

interface AsyncTemplateArgs {
  model: { value: unknown };
  container: HTMLElement;
  onRendered?: () => void;
}

type GridWithPendingTemplates = Awaited<ReturnType<typeof createDataGrid>> & {
  renderPendingTemplates: () => void;
};

describe('Keyboard Navigation', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  const DATA_SOURCE = [
    { id: 1, name: 'Item 1', group: 'A' },
    { id: 2, name: 'Item 2', group: 'A' },
    { id: 3, name: 'Item 3', group: 'B' },
    { id: 4, name: 'Item 4', group: 'B' },
    { id: 5, name: 'Item 5', group: 'C' },
  ];

  const EDITING_OPTIONS: DataGridProperties = {
    editing: { mode: 'cell', allowUpdating: true, startEditAction: 'dblClick' },
    keyboardNavigation: { editOnKeyPress: true },
  };
  const SELECTION_OPTIONS: DataGridProperties = {
    selection: { mode: 'multiple', showCheckBoxesMode: 'none' },
  };
  const COMMAND_MODIFIERS = [
    { modifierName: 'Ctrl', modifiers: { ctrlKey: true } },
    { modifierName: 'Meta', modifiers: { metaKey: true } },
  ];

  const getRowKey = (element: Element | null): number | undefined => {
    const row = element?.closest<HTMLTableRowElement>('tr.dx-data-row');

    return row ? Number(row.cells[0].textContent) : undefined;
  };

  describe('from focused expand command cell with batch editing (T1322130)', () => {
    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const createGridWithGrouping = (selectionMode: SelectionMode) => createDataGrid({
      dataSource: DATA_SOURCE,
      columns: ['name', { dataField: 'group', groupIndex: 0 }],
      editing: {
        mode: 'batch',
        allowUpdating: true,
      },
      selection: {
        mode: selectionMode,
      },
      scrolling: {
        mode: 'virtual',
      },
      grouping: {
        autoExpandAll: true,
      },
      keyboardNavigation: {
        enabled: true,
      },
    });

    // Grid structure with autoExpandAll: true:
    // Row 0: Group "A" (expanded)
    // Row 1: Data (Item 1)
    // Row 2: Data (Item 2)
    // Row 3: Group "B" (expanded)
    // Row 4: Data (Item 3)
    // Row 5: Data (Item 4)
    // Row 6: Group "C" (expanded)
    // Row 7: Data (Item 5)

    it.each<{ mode: SelectionMode; key: KeyboardNavKey }>([
      { mode: 'multiple', key: 'upArrow' },
      { mode: 'multiple', key: 'downArrow' },
      { mode: 'single', key: 'upArrow' },
      { mode: 'single', key: 'downArrow' },
    ])(
      'should not throw an error, while pressing $key (selection.mode: $mode)',
      async ({ key, mode }) => {
        const { instance, component } = await createGridWithGrouping(mode);

        const groupRow = component.getGroupRow(1);
        const expandCell = groupRow.getExpandCell();

        triggerPointerDown(expandCell);
        jest.runAllTimers();

        const keyboardNavController = getKeyboardNavigationController(instance);
        const prevRowIndex = keyboardNavController._focusedCellPosition.rowIndex;

        expect(() => {
          triggerKeyDown(instance, key);
          jest.runAllTimers();
        }).not.toThrow();

        const currentRowIndex = keyboardNavController._focusedCellPosition.rowIndex;

        switch (key) {
          case 'upArrow':
            expect(currentRowIndex).toBeLessThan(prevRowIndex);
            break;
          case 'downArrow':
            expect(currentRowIndex).toBeGreaterThan(prevRowIndex);
            break;
          default:
            throw new Error(`Unsupported key: ${key}`);
        }
      },
    );

    // NOTE: { mode: 'single', key: 'downArrow' } is excluded because
    // the _scrollBy fallback in _upDownKeysHandler only fires for upArrow,
    // so single+downArrow at boundary never throws an error.
    it.each<{ mode: SelectionMode; key: KeyboardNavKey }>([
      { mode: 'multiple', key: 'upArrow' },
      { mode: 'multiple', key: 'downArrow' },
      { mode: 'single', key: 'upArrow' },
    ])(
      'should not throw an error, while pressing $key on boundary rows (selection.mode: $mode)',
      async ({ key, mode }) => {
        const { instance, component } = await createGridWithGrouping(mode);

        let groupRowIndex: number | null = null;
        switch (key) {
          case 'upArrow':
            groupRowIndex = 0; // First group row index
            break;
          case 'downArrow':
            groupRowIndex = component.getGroupRows().length - 1; // Last group row index
            break;
          default:
            throw new Error(`Unsupported key: ${key}`);
        }

        const groupRow = component.getGroupRow(groupRowIndex);
        const expandCell = groupRow.getExpandCell();

        triggerPointerDown(expandCell);
        jest.runAllTimers();

        expect(() => {
          triggerKeyDown(instance, key);
          jest.runAllTimers();
        }).not.toThrow();
      },
    );
  });

  describe('from focused expand command cell (T1322440)', () => {
    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const createGridWithGrouping = () => createDataGrid({
      dataSource: DATA_SOURCE,
      columns: ['name', { dataField: 'group', groupIndex: 0 }],
      editing: {
        allowUpdating: true,
        allowDeleting: true,
      },
      selection: {
        mode: 'multiple',
      },
      grouping: {
        autoExpandAll: false,
      },
      keyboardNavigation: {
        enabled: true,
      },
    });

    // Grid structure with autoExpandAll: false:
    // Row 0: Group "A" (collapsed)
    // Row 1: Group "B" (collapsed)
    // Row 2: Group "C" (collapsed)

    it('should allow to focus the last group row', async () => {
      const { instance, component } = await createGridWithGrouping();

      const visibleGroupRows = component.getGroupRows();
      const startGroupRowIndex = visibleGroupRows.length - 2; // Group "B"
      const groupRow = component.getGroupRow(startGroupRowIndex);
      const expandCell = groupRow.getExpandCell();

      triggerPointerDown(expandCell); // expand the group row
      jest.runAllTimers();

      triggerPointerDown(expandCell); // and collapse it again to keep the expand cell focused
      jest.runAllTimers();

      expect(() => {
        triggerKeyDown(instance, 'downArrow');
        jest.runAllTimers();
      }).not.toThrow();

      const keyboardNavController = getKeyboardNavigationController(instance);
      const finishGroupRowIndex = visibleGroupRows.length - 1; // Group "C"

      expect(keyboardNavController._focusedCellPosition.rowIndex).toBe(finishGroupRowIndex);
    });
  });

  describe('editing a new row when allowUpdating is false (T1332312)', () => {
    type CreatedGrid = Awaited<ReturnType<typeof createDataGrid>>;

    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const createGridWithNewRow = (startEditAction: 'click' | 'dblClick' = 'click') => createDataGrid({
      dataSource: DATA_SOURCE,
      columns: ['name'],
      editing: {
        mode: 'batch',
        allowUpdating: false,
        allowAdding: true,
        startEditAction,
      },
      keyboardNavigation: {
        enabled: true,
      },
    });

    // Adds a new row, leaves editing, then focuses the new row's cell without editing it.
    const focusNewRowCell = async ({ instance, component }: CreatedGrid): Promise<number> => {
      await instance.addRow();
      await flushAsync();
      instance.closeEditCell();
      jest.runAllTimers();

      const newRowIndex = instance.getVisibleRows().findIndex((row) => row.isNewRow);
      const cell = component.getDataCell(newRowIndex, 0).getElement() as HTMLElement;

      triggerPointerDown(cell);
      jest.runAllTimers();

      return newRowIndex;
    };

    it('should enter cell edit mode on Enter for a new row', async () => {
      const grid = await createGridWithNewRow();
      const newRowIndex = await focusNewRowCell(grid);

      expect(grid.component.getDataCell(newRowIndex, 0).isEditCell).toBe(false);

      triggerKeyDown(grid.instance, 'enter');
      jest.runAllTimers();

      expect(grid.component.getDataCell(newRowIndex, 0).isEditCell).toBe(true);
    });

    it('should enter cell edit mode on Enter for a new row even when startEditAction is dblClick', async () => {
      const grid = await createGridWithNewRow('dblClick');
      const newRowIndex = await focusNewRowCell(grid);

      triggerKeyDown(grid.instance, 'enter');
      jest.runAllTimers();

      expect(grid.component.getDataCell(newRowIndex, 0).isEditCell).toBe(true);
    });

    it('should NOT enter cell edit mode on Enter for an existing row', async () => {
      const grid = await createGridWithNewRow();
      jest.runAllTimers();

      const cell = grid.component.getDataCell(0, 0).getElement() as HTMLElement;
      triggerPointerDown(cell);
      jest.runAllTimers();

      triggerKeyDown(grid.instance, 'enter');
      jest.runAllTimers();

      expect(grid.component.getDataCell(0, 0).isEditCell).toBe(false);
    });
  });

  describe('focused cell position on a changesOnly repaint', () => {
    const ROWS = [
      { id: 1, name: 'Item 1' },
      { id: 2, name: 'Item 2' },
      { id: 3, name: 'Item 3' },
    ];

    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const createGridWithRows = async (keyboardEnabled = true) => {
      const dataSource = ROWS.map((row) => ({ ...row }));
      const grid = await createDataGrid({
        dataSource,
        columns: ['id', 'name'],
        keyboardNavigation: {
          enabled: keyboardEnabled,
        },
      });
      await flushAsync();

      const refocus = jest.spyOn(grid.instance.getController('editorFactory'), 'refocus');

      return {
        ...grid,
        dataSource,
        refocus,
        keyboardNav: getKeyboardNavigationController(grid.instance),
      };
    };

    const repaintChangesOnly = async (instance: DataGridInstance): Promise<void> => {
      instance.refresh(true).catch(() => {});
      await flushAsync();
    };

    it('should shift the focused cell down when a row is inserted above it', async () => {
      const {
        dataSource, instance, keyboardNav, refocus, component,
      } = await createGridWithRows();

      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      jest.runAllTimers();

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 0, columnIndex: 1 });
      refocus.mockClear();

      dataSource.unshift({ id: 0, name: 'Item 0' });
      await repaintChangesOnly(instance);

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 1, columnIndex: 1 });
      expect(refocus).toHaveBeenCalled();
    });

    it('should keep the focused cell when a row is inserted below it', async () => {
      const {
        dataSource, instance, keyboardNav, refocus, component,
      } = await createGridWithRows();

      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      jest.runAllTimers();

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 0, columnIndex: 1 });
      refocus.mockClear();

      dataSource.push({ id: 4, name: 'Item 4' });
      await repaintChangesOnly(instance);

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 0, columnIndex: 1 });
      expect(refocus).not.toHaveBeenCalled();
    });

    it('should shift the focused cell up when a row above it is removed', async () => {
      const {
        dataSource, instance, keyboardNav, refocus, component,
      } = await createGridWithRows();

      triggerPointerDown(component.getDataCell(1, 1).getElement() as HTMLElement);
      jest.runAllTimers();

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 1, columnIndex: 1 });
      refocus.mockClear();

      dataSource.shift();
      await repaintChangesOnly(instance);

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 0, columnIndex: 1 });
      expect(refocus).toHaveBeenCalled();
    });

    it('should correct the focused cell even when keyboard navigation is disabled', async () => {
      const { dataSource, instance, keyboardNav } = await createGridWithRows(false);

      // No pointer handlers while kbn disabled, so seed the position directly
      keyboardNav._focusedCellPosition = { rowIndex: 0, columnIndex: 1 };

      dataSource.unshift({ id: 0, name: 'Item 0' });
      await repaintChangesOnly(instance);

      expect(keyboardNav._focusedCellPosition).toEqual({ rowIndex: 1, columnIndex: 1 });
    });
  });

  describe('Keys pressed with virtual scrolling while the scrolled-in rows wait for async templates (T1336240)', () => {
    const ROWS_KEYED_BY_INDEX = Array.from({ length: 200 }, (_, index) => ({ id: index, name: `Row ${index}` }));
    const FOCUSED_ROW_KEY = 5;
    const NEXT_ROW_KEY = FOCUSED_ROW_KEY + 1;
    const SCROLL_TOP = 60;

    const getRowKeys = ($container: dxElementWrapper, selector: string): (number | undefined)[] => {
      const container = $container.get<HTMLElement>(0);

      return Array.from(container.querySelectorAll(`.dx-datagrid-rowsview ${selector}`), getRowKey);
    };

    const focusRowAndScrollDown = async (
      focusedRowEnabled: boolean,
      columnIndex = 1,
      options: DataGridProperties = {},
    ): Promise<GridWithPendingTemplates> => {
      const pendingTemplates: (() => void)[] = [];
      const renderPendingTemplates = (): void => {
        while (pendingTemplates.length) {
          pendingTemplates.shift()?.();
          jest.runAllTimers();
        }
      };

      const grid = await createDataGrid({
        dataSource: ROWS_KEYED_BY_INDEX,
        height: 400,
        focusedRowEnabled,
        scrolling: { mode: 'virtual', renderAsync: true },
        columns: ['id', { dataField: 'name', cellTemplate: 'asyncTemplate' }],
        templatesRenderAsynchronously: true,
        integrationOptions: {
          templates: {
            asyncTemplate: {
              render({ model, container, onRendered }: AsyncTemplateArgs): void {
                pendingTemplates.push(() => {
                  container.append(String(model.value));
                  onRendered?.();
                });
              },
            },
          },
        },
        ...options,
      } as DataGridProperties);
      renderPendingTemplates();

      const cell = grid.component.getDataCell(FOCUSED_ROW_KEY, columnIndex);
      triggerPointerDown(cell.getElement() as HTMLElement);
      jest.runAllTimers();

      const dataController = grid.instance.getController('data');
      // @ts-expect-error
      dataController.setViewportPosition(SCROLL_TOP);
      jest.runAllTimers();

      expect(dataController.getRowIndexOffset()).toBeGreaterThan(0);
      expect(getRowKeys(grid.$container, 'tr.dx-data-row')[0]).toBe(0);
      expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);

      return { ...grid, renderPendingTemplates };
    };

    const VERTICAL_NAVIGATION_CASES = ['downArrow', 'upArrow'].flatMap(
      (keyName) => [true, false].map((focusedRowEnabled) => ({ keyName, focusedRowEnabled })),
    );

    it.each(VERTICAL_NAVIGATION_CASES)(
      'should ignore $keyName pressed while the rows are rendering (focusedRowEnabled: $focusedRowEnabled)',
      async ({ keyName, focusedRowEnabled }) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(focusedRowEnabled);

        triggerKeyDown(instance, keyName, document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);

        renderPendingTemplates();

        expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
      },
    );

    it.each([true, false])(
      'should focus the next row on downArrow pressed once the rows are rendered (focusedRowEnabled: %s)',
      async (focusedRowEnabled) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(focusedRowEnabled);

        renderPendingTemplates();
        triggerKeyDown(instance, 'downArrow', document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(NEXT_ROW_KEY);
        expect(getRowKey(document.activeElement)).toBe(NEXT_ROW_KEY);
      },
    );

    interface HorizontalNavigationCase {
      keyName: KeyboardNavKey;
      startColumnIndex: number;
      focusedRowEnabled: boolean;
    }

    const HORIZONTAL_NAVIGATION_CASES = [
      { keyName: 'rightArrow', startColumnIndex: 0 },
      { keyName: 'leftArrow', startColumnIndex: 1 },
      { keyName: 'end', startColumnIndex: 0 },
      { keyName: 'home', startColumnIndex: 1 },
    ].flatMap((navigationCase) => [true, false].map((focusedRowEnabled) => ({
      ...navigationCase,
      focusedRowEnabled,
    }))) as HorizontalNavigationCase[];

    it.each<HorizontalNavigationCase>(HORIZONTAL_NAVIGATION_CASES)(
      'should keep the focused cell on $keyName pressed while the rows are rendering (focusedRowEnabled: $focusedRowEnabled)',
      async ({ keyName, startColumnIndex, focusedRowEnabled }) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
          focusedRowEnabled,
          startColumnIndex,
        );
        const focusedColumnIndex = instance.option('focusedColumnIndex');
        const focusedCellIndex = document.activeElement?.closest('td')?.cellIndex;

        triggerKeyDown(instance, keyName, document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);

        renderPendingTemplates();

        expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
        expect(instance.option('focusedColumnIndex')).toBe(focusedColumnIndex);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
        expect(document.activeElement?.closest('td')?.cellIndex).toBe(focusedCellIndex);
      },
    );

    it.each([
      { keyName: 'rightArrow', startColumnIndex: 0, expectedColumnIndex: 1 },
      { keyName: 'home', startColumnIndex: 1, expectedColumnIndex: 0 },
    ])(
      'should focus the cell in column $expectedColumnIndex on $keyName pressed once the rows are rendered',
      async ({ keyName, startColumnIndex, expectedColumnIndex }) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
          false,
          startColumnIndex,
        );

        renderPendingTemplates();
        triggerKeyDown(instance, keyName, document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
        expect(instance.option('focusedColumnIndex')).toBe(expectedColumnIndex);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
        expect(document.activeElement?.closest('td')?.cellIndex).toBe(expectedColumnIndex);
      },
    );

    it('should keep focusedRowIndex on Ctrl+downArrow pressed while the rows are rendering (focusedRowEnabled: false)', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(false);

      triggerKeyDown(instance, 'downArrow', document.activeElement, { ctrlKey: true });
      jest.runAllTimers();
      renderPendingTemplates();

      expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
    });

    it('should keep highlighting the focused row while the rows are rendering and once they are rendered', async () => {
      const { instance, $container, renderPendingTemplates } = await focusRowAndScrollDown(true);

      triggerKeyDown(instance, 'downArrow', document.activeElement);
      jest.runAllTimers();

      expect(getRowKeys($container, 'tr.dx-row-focused')).toEqual([FOCUSED_ROW_KEY]);

      renderPendingTemplates();

      expect(instance.option('focusedRowKey')).toBe(FOCUSED_ROW_KEY);
      expect(getRowKeys($container, 'tr.dx-row-focused')).toEqual([FOCUSED_ROW_KEY]);
    });

    it.each(['enter', 'F2', 'x'])(
      'should not start editing on %s pressed while the rows are rendering',
      async (keyName) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
          false,
          1,
          EDITING_OPTIONS,
        );

        triggerKeyDown(instance, keyName, document.activeElement);
        jest.runAllTimers();
        renderPendingTemplates();

        expect(instance.getController('editing').isEditing()).toBe(false);
      },
    );

    it('should not start editing on Meta+x pressed while the rows are rendering', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
        false,
        1,
        EDITING_OPTIONS,
      );

      triggerKeyDown(instance, 'x', document.activeElement, { metaKey: true });
      jest.runAllTimers();
      renderPendingTemplates();

      expect(instance.getController('editing').isEditing()).toBe(false);
    });

    it.each(COMMAND_MODIFIERS)(
      'should not prevent the default action of $modifierName+c pressed while the rows are rendering',
      async ({ modifiers }) => {
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
          false,
          1,
          EDITING_OPTIONS,
        );

        const { preventDefault, stopPropagation } = triggerKeyDown(
          instance,
          'c',
          document.activeElement,
          modifiers,
        );
        jest.runAllTimers();
        renderPendingTemplates();

        expect(preventDefault).toHaveBeenCalledTimes(0);
        expect(stopPropagation).toHaveBeenCalledTimes(0);
        expect(instance.getController('editing').isEditing()).toBe(false);
      },
    );

    it('should select all rows on Meta+A pressed while the rows are rendering', async () => {
      const { instance } = await focusRowAndScrollDown(false, 1, {
        ...EDITING_OPTIONS,
        ...SELECTION_OPTIONS,
      });

      triggerKeyDown(instance, 'a', document.activeElement, { metaKey: true });
      jest.runAllTimers();

      expect(instance.getSelectedRowKeys()).toHaveLength(ROWS_KEYED_BY_INDEX.length);
      expect(instance.getController('editing').isEditing()).toBe(false);
    });

    it('should focus the search panel on Meta+F pressed while the rows are rendering', async () => {
      const { instance, $container } = await focusRowAndScrollDown(false, 1, {
        ...EDITING_OPTIONS,
        searchPanel: { visible: true },
      });

      triggerKeyDown(instance, 'f', document.activeElement, { metaKey: true });
      jest.runAllTimers();

      const searchInput = $container.get<HTMLElement>(0).querySelector('.dx-datagrid-search-panel input');
      expect(document.activeElement).toBe(searchInput);
      expect(instance.getController('editing').isEditing()).toBe(false);
    });

    it('should start editing the focused cell on enter pressed once the rows are rendered', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
        false,
        1,
        EDITING_OPTIONS,
      );

      renderPendingTemplates();
      triggerKeyDown(instance, 'enter', document.activeElement);
      jest.runAllTimers();

      expect(instance.option('editing.editRowKey')).toBe(FOCUSED_ROW_KEY);
      expect(instance.option('editing.editColumnName')).toBe('name');
    });

    it('should not select a row on space pressed while the rows are rendering', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
        false,
        1,
        SELECTION_OPTIONS,
      );

      triggerKeyDown(instance, 'space', document.activeElement);
      jest.runAllTimers();
      renderPendingTemplates();

      expect(instance.getSelectedRowKeys()).toEqual([]);
    });

    it('should select the focused row on space pressed once the rows are rendered', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
        false,
        1,
        SELECTION_OPTIONS,
      );

      renderPendingTemplates();
      triggerKeyDown(instance, 'space', document.activeElement);
      jest.runAllTimers();

      expect(instance.getSelectedRowKeys()).toEqual([FOCUSED_ROW_KEY]);
    });

    it('should ignore tab pressed while the rows are rendering', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(false, 0);

      triggerKeyDown(instance, 'tab', document.activeElement);
      jest.runAllTimers();
      renderPendingTemplates();

      expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
      expect(instance.option('focusedColumnIndex')).toBe(0);
    });

    it('should focus the next cell on tab pressed once the rows are rendered', async () => {
      const { instance, renderPendingTemplates } = await focusRowAndScrollDown(false, 0);

      renderPendingTemplates();
      triggerKeyDown(instance, 'tab', document.activeElement);
      jest.runAllTimers();

      expect(instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
      expect(instance.option('focusedColumnIndex')).toBe(1);
    });

    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const recordFocusChangingEvents = () => {
      const raisedEvents: string[] = [];
      const options: DataGridProperties = {
        onFocusedCellChanging: (): void => { raisedEvents.push('onFocusedCellChanging'); },
        onFocusedRowChanging: (): void => { raisedEvents.push('onFocusedRowChanging'); },
      };

      return { raisedEvents, options };
    };

    it.each([true, false])(
      'should not raise onFocusedCellChanging and onFocusedRowChanging for downArrow pressed while the rows are rendering (focusedRowEnabled: %s)',
      async (focusedRowEnabled) => {
        const { raisedEvents, options } = recordFocusChangingEvents();
        const { instance, renderPendingTemplates } = await focusRowAndScrollDown(
          focusedRowEnabled,
          1,
          options,
        );
        raisedEvents.length = 0;

        triggerKeyDown(instance, 'downArrow', document.activeElement);
        jest.runAllTimers();
        renderPendingTemplates();

        expect(raisedEvents).toEqual([]);
      },
    );

    it('should prevent the default action and stop the propagation of downArrow pressed while the rows are rendering', async () => {
      const { instance } = await focusRowAndScrollDown(false);

      const { preventDefault, stopPropagation } = triggerKeyDown(
        instance,
        'downArrow',
        document.activeElement,
      );

      expect(preventDefault).toHaveBeenCalled();
      expect(stopPropagation).toHaveBeenCalled();
    });
  });

  describe('Keys pressed while re-rendered rows wait for async templates', () => {
    const ROWS = Array.from({ length: 200 }, (_, index) => ({ id: index, name: `Row ${index}`, price: index }));
    const FOCUSED_ROW_KEY = 5;
    const NEXT_ROW_KEY = FOCUSED_ROW_KEY + 1;
    const UPDATED_ROW_KEY = 15;
    const LAST_COLUMN_INDEX = 2;
    const SCROLL_TOP = 60;

    type RowsChange = (instance: DataGridInstance) => void;

    const pushUpdate: RowsChange = (instance) => {
      instance.getDataSource().store().push([
        { type: 'update', key: UPDATED_ROW_KEY, data: { price: 1000 } },
      ]);
    };

    const createGrid = async (
      options: DataGridProperties = {},
    ): Promise<GridWithPendingTemplates> => {
      const pendingTemplates: (() => void)[] = [];
      const renderPendingTemplates = (): void => {
        while (pendingTemplates.length) {
          pendingTemplates.shift()?.();
          jest.runAllTimers();
        }
      };

      const grid = await createDataGrid({
        dataSource: ROWS.map((row) => ({ ...row })),
        repaintChangesOnly: true,
        columns: [
          'id',
          { dataField: 'name', cellTemplate: 'asyncTemplate' },
          { dataField: 'price', cellTemplate: 'asyncTemplate' },
        ],
        templatesRenderAsynchronously: true,
        integrationOptions: {
          templates: {
            asyncTemplate: {
              render({ model, container, onRendered }: AsyncTemplateArgs): void {
                pendingTemplates.push(() => {
                  container.append(String(model.value));
                  onRendered?.();
                });
              },
            },
          },
        },
        ...options,
      } as DataGridProperties);
      renderPendingTemplates();

      return { ...grid, renderPendingTemplates };
    };

    const focusCell = (
      { instance, component }: GridWithPendingTemplates,
      rowIndex: number,
      columnIndex: number,
    ): void => {
      const cell = component.getDataCell(rowIndex, columnIndex);
      triggerPointerDown(cell.getElement() as HTMLElement);
      jest.runAllTimers();

      expect(document.activeElement?.closest('tr')).toBe(instance.getRowElement(rowIndex)?.[0]);
    };

    const changeRows = (instance: DataGridInstance, change: RowsChange): void => {
      change(instance);
      jest.runAllTimers();

      expect(instance.getView('rowsView').isWaitingForAsyncTemplates()).toBe(true);
    };

    interface SameRowsChangeCase {
      change: string;
      options: DataGridProperties;
      act: RowsChange;
    }

    const SAME_ROWS_CHANGES: SameRowsChangeCase[] = [
      { change: 'an update of another row', options: {}, act: pushUpdate },
      { change: 'an update that re-renders all rows', options: { repaintChangesOnly: false }, act: pushUpdate },
      {
        change: 'a refresh',
        options: {},
        act: (instance): void => { instance.refresh().catch(() => {}); },
      },
    ];

    const focusCellAndChangeRows = async (
      { options, act }: SameRowsChangeCase,
      columnIndex: number,
      extraOptions: DataGridProperties = {},
    ): Promise<GridWithPendingTemplates> => {
      const grid = await createGrid({ ...options, ...extraOptions });
      focusCell(grid, FOCUSED_ROW_KEY, columnIndex);
      changeRows(grid.instance, act);

      return grid;
    };

    it.each(SAME_ROWS_CHANGES.flatMap((changeCase) => [true, false].map((focusedRowEnabled) => ({
      ...changeCase,
      focusedRowEnabled,
    }))))(
      'should focus the next row on downArrow pressed while $change is rendering (focusedRowEnabled: $focusedRowEnabled)',
      async ({ focusedRowEnabled, ...changeCase }) => {
        const { instance, renderPendingTemplates } = await focusCellAndChangeRows(
          changeCase,
          1,
          { focusedRowEnabled },
        );

        triggerKeyDown(instance, 'downArrow', document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(NEXT_ROW_KEY);
        expect(getRowKey(document.activeElement)).toBe(NEXT_ROW_KEY);

        renderPendingTemplates();

        expect(getRowKey(document.activeElement)).toBe(NEXT_ROW_KEY);
      },
    );

    it.each(SAME_ROWS_CHANGES)(
      'should focus the next cell on rightArrow pressed while $change is rendering',
      async (changeCase) => {
        const { instance, renderPendingTemplates } = await focusCellAndChangeRows(changeCase, 0);

        triggerKeyDown(instance, 'rightArrow', document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedColumnIndex')).toBe(1);
        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
        expect(document.activeElement?.closest('td')?.cellIndex).toBe(1);

        renderPendingTemplates();

        expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
        expect(document.activeElement?.closest('td')?.cellIndex).toBe(1);
      },
    );

    it.each(SAME_ROWS_CHANGES)(
      'should focus the first cell of the next row on tab pressed in the last column while $change is rendering',
      async (changeCase) => {
        const { instance } = await focusCellAndChangeRows(changeCase, LAST_COLUMN_INDEX);

        triggerKeyDown(instance, 'tab', document.activeElement);
        jest.runAllTimers();

        expect(instance.option('focusedRowIndex')).toBe(NEXT_ROW_KEY);
        expect(instance.option('focusedColumnIndex')).toBe(0);
        expect(getRowKey(document.activeElement)).toBe(NEXT_ROW_KEY);
      },
    );

    it.each(SAME_ROWS_CHANGES)(
      'should start editing the focused cell on enter pressed while $change is rendering',
      async (changeCase) => {
        const { instance } = await focusCellAndChangeRows(changeCase, 1, EDITING_OPTIONS);

        triggerKeyDown(instance, 'enter', document.activeElement);
        jest.runAllTimers();

        expect(instance.option('editing.editRowKey')).toBe(FOCUSED_ROW_KEY);
        expect(instance.option('editing.editColumnName')).toBe('name');
      },
    );

    it.each(SAME_ROWS_CHANGES)(
      'should select the focused row on space pressed while $change is rendering',
      async (changeCase) => {
        const { instance } = await focusCellAndChangeRows(changeCase, 1, SELECTION_OPTIONS);

        triggerKeyDown(instance, 'space', document.activeElement);
        jest.runAllTimers();

        expect(instance.getSelectedRowKeys()).toEqual([FOCUSED_ROW_KEY]);
      },
    );

    interface SameRowsLayoutCase {
      layout: string;
      options: DataGridProperties;
      focusedRowIndex: number;
      prepare?: (grid: GridWithPendingTemplates) => Promise<void>;
    }

    it.each<SameRowsLayoutCase>([
      {
        layout: 'grouped rows',
        options: {
          customizeColumns: (columns): void => {
            columns[2].groupIndex = 0;
            columns[2].calculateGroupValue = (): string => 'All';
          },
        },
        focusedRowIndex: FOCUSED_ROW_KEY + 1,
      },
      {
        layout: 'legacy fixed columns',
        options: {
          // @ts-expect-error private option
          columnFixing: { legacyMode: true },
          customizeColumns: (columns): void => { columns[0].fixed = true; },
        },
        focusedRowIndex: FOCUSED_ROW_KEY,
      },
      {
        layout: 'an expanded detail row',
        options: {
          masterDetail: {
            enabled: true,
            template: (container: HTMLElement): void => { container.append('Detail'); },
          },
        },
        focusedRowIndex: FOCUSED_ROW_KEY,
        prepare: async ({ instance, renderPendingTemplates }): Promise<void> => {
          const expanding = instance.expandRow(UPDATED_ROW_KEY);
          jest.runAllTimers();
          renderPendingTemplates();
          await expanding;
        },
      },
    ])(
      'should focus the next row on downArrow pressed while an update re-renders $layout',
      async ({ options, focusedRowIndex, prepare }) => {
        const grid = await createGrid({
          ...options,
          repaintChangesOnly: false,
          focusedRowEnabled: true,
        });
        await prepare?.(grid);
        focusCell(grid, focusedRowIndex, 1);
        changeRows(grid.instance, pushUpdate);

        triggerKeyDown(grid.instance, 'downArrow', document.activeElement);
        jest.runAllTimers();

        expect(grid.instance.option('focusedRowIndex')).toBe(focusedRowIndex + 1);
        expect(document.activeElement?.closest('tr'))
          .toBe(grid.instance.getRowElement(focusedRowIndex + 1)?.[0]);
      },
    );

    interface RowsLayoutChangeCase {
      change: string;
      options: DataGridProperties;
      act: RowsChange;
    }

    it.each<RowsLayoutChangeCase>([
      {
        change: 'an inserted row',
        options: {},
        act: (instance): void => {
          instance.getDataSource().store().push([{
            type: 'insert',
            data: { id: ROWS.length, name: 'New row', price: 0 },
            index: UPDATED_ROW_KEY,
          }]);
        },
      },
      {
        change: 'an update queued after a scroll',
        options: { height: 400, scrolling: { mode: 'virtual', renderAsync: true } },
        act: (instance): void => {
          // @ts-expect-error
          instance.getController('data').setViewportPosition(SCROLL_TOP);
          jest.runAllTimers();
          pushUpdate(instance);
        },
      },
    ])('should ignore downArrow pressed while $change is rendering', async ({ options, act }) => {
      const grid = await createGrid(options);
      focusCell(grid, FOCUSED_ROW_KEY, 1);
      changeRows(grid.instance, act);

      triggerKeyDown(grid.instance, 'downArrow', document.activeElement);
      jest.runAllTimers();
      grid.renderPendingTemplates();

      expect(grid.instance.option('focusedRowIndex')).toBe(FOCUSED_ROW_KEY);
      expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
    });

    it('should ignore downArrow pressed in a master row while its collapsed detail row is rendering', async () => {
      const grid = await createGrid({
        repaintChangesOnly: false,
        masterDetail: {
          enabled: true,
          template: (container: HTMLElement): void => { container.append('Detail'); },
        },
      });
      const expanding = grid.instance.expandRow(UPDATED_ROW_KEY);
      jest.runAllTimers();
      grid.renderPendingTemplates();
      await expanding;
      focusCell(grid, UPDATED_ROW_KEY, 1);
      changeRows(grid.instance, (instance): void => {
        instance.collapseRow(UPDATED_ROW_KEY).catch(() => {});
      });

      triggerKeyDown(grid.instance, 'downArrow', document.activeElement);
      jest.runAllTimers();
      grid.renderPendingTemplates();

      expect(grid.instance.option('focusedRowIndex')).toBe(UPDATED_ROW_KEY);
      expect(document.activeElement?.closest('tr')).toBe(grid.instance.getRowElement(UPDATED_ROW_KEY)?.[0]);
    });

    it('should ignore leftArrow pressed while the rows without a hidden column are rendering', async () => {
      const grid = await createGrid();
      focusCell(grid, FOCUSED_ROW_KEY, LAST_COLUMN_INDEX);
      changeRows(grid.instance, (instance): void => {
        instance.columnOption('name', 'visible', false);
      });

      triggerKeyDown(grid.instance, 'leftArrow', document.activeElement);
      jest.runAllTimers();

      expect(document.activeElement?.closest('td')?.cellIndex).toBe(LAST_COLUMN_INDEX);

      grid.renderPendingTemplates();

      expect(grid.instance.option('focusedColumnIndex')).toBe(1);
      expect(getRowKey(document.activeElement)).toBe(FOCUSED_ROW_KEY);
      expect(document.activeElement?.closest('td')?.cellIndex).toBe(1);
    });
  });

  describe('Focus after the rows are re-rendered with async templates', () => {
    const PAGE_SIZE = 3;
    const ROWS = Array.from({ length: PAGE_SIZE * 2 }, (_, index) => ({ id: index, name: `Row ${index}` }));
    const FOCUSED_COLUMN_INDEX = 1;

    const getFocusedCell = (): { rowKey: number; columnIndex: number } | undefined => {
      const cell = document.activeElement?.closest('td');
      const row = cell?.closest<HTMLTableRowElement>('tr.dx-data-row');

      return cell && row
        ? { rowKey: Number(row.cells[0].textContent), columnIndex: cell.cellIndex }
        : undefined;
    };

    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const createGridWithFocusedCell = async () => {
      const pendingTemplates: (() => void)[] = [];
      const renderPendingTemplates = (): void => {
        while (pendingTemplates.length) {
          pendingTemplates.shift()?.();
          jest.runAllTimers();
        }
      };

      const grid = await createDataGrid({
        dataSource: ROWS,
        paging: { pageSize: PAGE_SIZE },
        columns: ['id', { dataField: 'name', cellTemplate: 'asyncTemplate' }],
        templatesRenderAsynchronously: true,
        integrationOptions: {
          templates: {
            asyncTemplate: {
              render({ model, container, onRendered }: AsyncTemplateArgs): void {
                pendingTemplates.push(() => {
                  container.append(String(model.value));
                  onRendered?.();
                });
              },
            },
          },
        },
      } as DataGridProperties);
      renderPendingTemplates();

      const cell = grid.component.getDataCell(0, FOCUSED_COLUMN_INDEX);
      triggerPointerDown(cell.getElement() as HTMLElement);
      jest.runAllTimers();

      return { ...grid, renderPendingTemplates };
    };

    interface ReRenderCase {
      action: string;
      act: (instance: DataGridInstance) => Promise<void> | void;
      expectedRowKey: number;
    }

    it.each<ReRenderCase>([
      {
        action: 'refresh',
        act: (instance): Promise<void> => instance.refresh(),
        expectedRowKey: 0,
      },
      {
        action: 'repaint',
        act: (instance): void => { instance.repaint(); },
        expectedRowKey: 0,
      },
      {
        action: 'pageDown',
        act: (instance): void => { triggerKeyDown(instance, 'pageDown', document.activeElement); },
        expectedRowKey: PAGE_SIZE,
      },
    ])(
      'should focus the cell in row $expectedRowKey after $action once the new rows are rendered',
      async ({ act, expectedRowKey }) => {
        const { instance, renderPendingTemplates } = await createGridWithFocusedCell();

        const acting = act(instance);
        jest.runAllTimers();
        renderPendingTemplates();
        await acting;

        expect(getFocusedCell()).toEqual({
          rowKey: expectedRowKey,
          columnIndex: FOCUSED_COLUMN_INDEX,
        });
      },
    );
  });

  describe('new position by navigation code in a 3x3 grid', () => {
    it.each([
      [[1, undefined], 'cell', 'next', [0, 0]],
      [[0, 0], 'cell', 'next', [1, 0]],
      [[0, 0], 'cell', 'nextInRow', [1, 0]],
      [[2, 0], 'cell', 'next', [0, 1]],
      [[2, 0], 'cell', 'nextInRow', [2, 0]],
      [[2, 2], 'cell', 'next', [2, 2]],
      [[0, 0], 'row', 'next', [0, 1]],
      [[1, 1], 'cell', 'previous', [0, 1]],
      [[1, 1], 'cell', 'previousInRow', [0, 1]],
      [[0, 1], 'cell', 'previous', [2, 0]],
      [[0, 1], 'cell', 'previousInRow', [0, 1]],
      [[0, 0], 'cell', 'previous', [0, 0]],
      [[1, 1], 'row', 'previous', [2, 0]],
      [[1, 1], 'cell', 'upArrow', [1, 0]],
      [[1, 0], 'cell', 'upArrow', [1, 0]],
      [[1, 1], 'cell', 'downArrow', [1, 2]],
      [[1, 2], 'cell', 'downArrow', [1, 2]],
    ] as const)(
      'should move from %j (%s) by %s to %j',
      async ([startColumnIndex, startRowIndex], elementType, code, [columnIndex, rowIndex]) => {
        const { instance, component } = await createDataGrid({
          dataSource: DATA_SOURCE.slice(0, 3),
          keyExpr: 'id',
          columns: ['id', 'name', 'group'],
        });
        triggerPointerDown(component.getDataCell(0, 0).getElement() as HTMLElement);
        jest.runAllTimers();

        const controller = getKeyboardNavigationController(instance);
        const start = { columnIndex: startColumnIndex, rowIndex: startRowIndex };

        expect(controller._getNewPositionByCode(start, elementType, code))
          .toEqual({ columnIndex, rowIndex });
      },
    );
  });

  describe('cell validity in grouped rows', () => {
    const GROUPED: DataGridProperties = {
      columns: ['id', 'name', { dataField: 'group', groupIndex: 0 }],
    };
    const SHOWN_WHEN_GROUPED: DataGridProperties = {
      columns: ['id', { dataField: 'group', groupIndex: 0, showWhenGrouped: true }],
      summary: { groupItems: [{ column: 'id', summaryType: 'count', showInGroupFooter: true }] },
    };
    const TWO_GROUP_LEVELS: DataGridProperties = {
      columns: ['id', { dataField: 'group', groupIndex: 0 }, { dataField: 'name', groupIndex: 1 }],
    };

    const getCell = (
      instance: DataGridInstance,
      rowIndex: number,
      cellIndex: number,
    ): dxElementWrapper => $(instance.getRowElement(rowIndex)?.[0]).children().eq(cellIndex);

    it.each([
      ['a data cell of an ungrouped column', true, GROUPED, 1, 1],
      ['the group indent cell of a data row', false, GROUPED, 1, 0],
      ['a data cell of a column shown when grouped', true, SHOWN_WHEN_GROUPED, 1, 2],
      ['the group indent cell of a column shown when grouped', false, SHOWN_WHEN_GROUPED, 1, 0],
      ['a group footer cell of a column shown when grouped', false, SHOWN_WHEN_GROUPED, 3, 2],
      ['the caption cell of an outer group row', true, TWO_GROUP_LEVELS, 0, 1],
    ] as const)(
      '%s is valid: %s',
      async (_, expected, options, rowIndex, cellIndex) => {
        const { instance } = await createDataGrid({
          dataSource: DATA_SOURCE,
          keyExpr: 'id',
          ...options,
        });
        const controller = getKeyboardNavigationController(instance);

        expect(controller.isCellValid(getCell(instance, rowIndex, cellIndex))).toBe(expected);
      },
    );

    it('a detached cell is not valid', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE,
        keyExpr: 'id',
        ...GROUPED,
      });
      const controller = getKeyboardNavigationController(instance);

      expect(controller.isCellValid($('<td>'))).toBe(false);
    });

    it('a detached spanning cell is not valid', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE,
        keyExpr: 'id',
        ...GROUPED,
      });
      const controller = getKeyboardNavigationController(instance);

      expect(controller.isCellValid($('<td>').attr('colspan', '2'))).toBe(false);
    });

    it('a spanning cell past the last column is not valid', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE,
        keyExpr: 'id',
        ...GROUPED,
      });
      const controller = getKeyboardNavigationController(instance);
      const $cell = $('<td>').attr('colspan', '2').appendTo($(instance.getRowElement(1)?.[0]));

      expect(controller.isCellValid($cell)).toBe(false);
    });
  });

  describe('cell tabindex after render', () => {
    const getTabbableCells = ($container: dxElementWrapper): (string | null)[] => {
      const container = $container.get<HTMLElement>(0);

      return Array.from(
        container.querySelectorAll('.dx-datagrid-rowsview td[tabindex]'),
        (cell) => cell.textContent,
      );
    };

    const SECOND_COLUMN: DataGridProperties = { focusedRowIndex: 0, focusedColumnIndex: 1 };
    const COLUMN_OUT_OF_RANGE: DataGridProperties = { focusedRowIndex: 0, focusedColumnIndex: 10 };
    const ROW_DRAGGING: DataGridProperties = {
      rowDragging: { allowReordering: true, showDragIcons: true },
    };
    const DETAIL_ROW: DataGridProperties = {
      masterDetail: { enabled: true, autoExpandAll: true },
      focusedRowIndex: 1,
      focusedColumnIndex: 0,
    };
    const GROUP_INDENT_CELL: DataGridProperties = {
      columns: ['id', 'name', { dataField: 'group', groupIndex: 0 }],
      focusedRowIndex: 1,
      focusedColumnIndex: 0,
    };

    it.each<[string, DataGridProperties, string[]]>([
      ['the cell in the focused column', {}, ['1']],
      ['the cell in a focused column other than the first', SECOND_COLUMN, ['Item 1']],
      ['the last cell when the focused column is out of range', COLUMN_OUT_OF_RANGE, ['Item 1']],
      ['only the first valid cell after the drag cell', ROW_DRAGGING, ['1']],
      ['no cell when the focused row is a detail row', DETAIL_ROW, []],
      ['no cell when the focused cell is a group indent cell', GROUP_INDENT_CELL, []],
    ])('%s gets the tabindex', async (_, options, expected) => {
      const { $container } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        keyExpr: 'id',
        columns: ['id', 'name'],
        ...options,
      });

      expect(getTabbableCells($container)).toEqual(expected);
    });

    it('the tabindex comes from the tabIndex option', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        keyExpr: 'id',
        columns: ['id', 'name'],
        tabIndex: 3,
      });

      expect(instance.getCellElement(0, 0)?.getAttribute('tabindex')).toBe('3');
    });

    it('the cell focus type is set', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        keyExpr: 'id',
        columns: ['id', 'name'],
      });

      expect(getKeyboardNavigationController(instance).isCellFocusType()).toBe(true);
    });
  });

  describe('focus while editing in cell mode', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    const createEditableGrid = (
      options: DataGridProperties = {},
    ): ReturnType<typeof createDataGrid> => createDataGrid({
      dataSource: DATA_SOURCE.slice(0, 3),
      keyExpr: 'id',
      columns: ['id', 'name'],
      editing: { mode: 'cell', allowUpdating: true },
      keyboardNavigation: { editOnKeyPress: true },
      ...options,
    });

    const cancelEditing = (e: { cancel?: boolean }): void => {
      e.cancel = true;
    };

    it('arrow keys stay in an editor opened after a fast-editing editor was closed', async () => {
      const { instance, component } = await createEditableGrid();
      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      jest.runAllTimers();
      triggerKeyDown(instance, 'a');
      jest.runAllTimers();
      instance.closeEditCell();
      jest.runAllTimers();

      instance.editCell(1, 1);
      jest.runAllTimers();
      triggerKeyDown(instance, 'leftArrow', instance.getCellElement(1, 1)?.querySelector('input'));
      jest.runAllTimers();

      expect(component.getDataCell(1, 1).isEditCell).toBe(true);
    });

    it('the cell of an editor opened by the API is scrolled into view', async () => {
      // JSDOM has no layout: without client rects the cell isn't :visible
      jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
      const { instance } = await createEditableGrid({ height: 100 });
      const scrollToElement = jest.spyOn(instance.getView('rowsView'), '_scrollToElement');

      instance.editCell(1, 1);
      jest.runAllTimers();

      expect(scrollToElement.mock.calls.map(([$element]) => $element.get(0)))
        .toContain(instance.getCellElement(1, 1));
    });

    it('a clicked cell gets focus when onEditingStart cancels editing', async () => {
      const { instance, component } = await createEditableGrid({ onEditingStart: cancelEditing });
      const cell = component.getDataCell(1, 1).getElement() as HTMLElement;

      triggerPointerDown(cell);
      instance.editCell(1, 1);
      jest.runAllTimers();

      expect(document.activeElement).toBe(cell);
      expect(cell.classList.contains('dx-cell-focus-disabled')).toBe(true);
    });

    it('a cell keeps its visible focus when onEditingStart cancels editing on Enter', async () => {
      const { instance, component } = await createEditableGrid({ onEditingStart: cancelEditing });
      const cell = component.getDataCell(1, 1).getElement() as HTMLElement;
      instance.focus(cell);
      jest.runAllTimers();

      triggerKeyDown(instance, 'enter');
      jest.runAllTimers();

      expect(document.activeElement).toBe(cell);
      expect(cell.classList.contains('dx-cell-focus-disabled')).toBe(false);
    });
  });

  describe('focused row after a save that moves rows (T1338844)', () => {
    type Item = typeof DATA_SOURCE[number];

    const resolveLater = <T>(value: T): Promise<T> => {
      const deferred = Deferred<T>();
      // eslint-disable-next-line no-restricted-globals -- emulates an async store
      setTimeout(() => { deferred.resolve(value); });
      return deferred.promise();
    };

    const createAsyncStore = (): CustomStore<Item, number> => {
      const items = DATA_SOURCE.slice(0, 3);

      return new CustomStore<Item, number>({
        key: 'id',
        load: (): Promise<Item[]> => resolveLater(items.slice()),
        insert: (values): Promise<Item> => {
          const item = { ...values, id: items.length + 1 };
          items.push(item);
          return resolveLater(item);
        },
      });
    };

    const isFocusInsideCell = (
      instance: DataGridInstance,
      rowIndex: number,
      columnIndex: number,
    ): boolean => {
      const cell = instance.getCellElement(rowIndex, columnIndex);

      return !!cell?.contains(document.activeElement);
    };

    const pressTabOnNewRowLastCell = async (
      options: DataGridProperties,
    ): Promise<DataGridInstance> => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        columns: ['id', 'name'],
        ...options,
        editing: {
          mode: 'cell',
          allowAdding: true,
          allowUpdating: true,
          newRowPosition: 'first',
          ...options.editing,
        },
      });

      await instance.addRow();
      await flushAsync();
      instance.editCell(0, 1);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'New item');

      triggerKeyDown(instance, 'tab', instance.getCellElement(0, 1)?.querySelector('input'));
      await flushAsync();
      jest.runAllTimers();

      return instance;
    };

    it.each<{ name: string; getOptions: () => DataGridProperties }>([
      { name: 'a full repaint', getOptions: (): DataGridProperties => ({}) },
      {
        name: 'a changes-only repaint',
        getOptions: (): DataGridProperties => ({ repaintChangesOnly: true }),
      },
      {
        name: 'a changes-only repaint of a row that keeps its key',
        getOptions: (): DataGridProperties => ({
          repaintChangesOnly: true,
          onInitNewRow: (e): void => { e.data.id = 10; },
        }),
      },
      {
        name: 'an async store',
        getOptions: (): DataGridProperties => ({ dataSource: createAsyncStore() }),
      },
    ])('should edit and focus the next row\'s first cell when the new row moves after $name', async ({ getOptions }) => {
      const instance = await pressTabOnNewRowLastCell(getOptions());

      expect(instance.getCellElement(3, 1)?.textContent).toBe('New item');
      expect(instance.option('editing.editRowKey')).toBe(1);
      expect(instance.option('editing.editColumnName')).toBe('id');
      expect(isFocusInsideCell(instance, 0, 0)).toBe(true);
    });

    it('should focus the next row\'s first cell when the new row moves and the next row is not editable', async () => {
      const instance = await pressTabOnNewRowLastCell({
        editing: { allowUpdating: (e): boolean => !!e.row?.isNewRow },
      });

      expect(instance.getCellElement(3, 1)?.textContent).toBe('New item');
      expect(isFocusInsideCell(instance, 0, 0)).toBe(true);
    });

    it('should edit and focus the next row\'s first cell when the edited row moves on sorting', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
        editing: { mode: 'cell', allowUpdating: true },
      });

      instance.editCell(0, 1);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'Moved item');

      triggerKeyDown(instance, 'tab', instance.getCellElement(0, 1)?.querySelector('input'));
      await flushAsync();

      expect(instance.getKeyByRowIndex(2)).toBe(1);
      expect(instance.option('editing.editRowKey')).toBe(2);
      expect(isFocusInsideCell(instance, 0, 0)).toBe(true);
    });

    it.each(['full', 'reshape'] as const)('should keep the focused cell on its row when a batch save moves a row above it (refreshMode: %s)', async (refreshMode) => {
      const { instance, component } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
        editing: { mode: 'batch', allowUpdating: true, refreshMode },
      });

      triggerPointerDown(component.getDataCell(2, 1).getElement() as HTMLElement);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'Moved item');

      instance.saveEditData().catch(() => {});
      await flushAsync();

      expect(instance.getKeyByRowIndex(2)).toBe(1);
      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: 1, columnIndex: 1 });
    });

    it.each<{
      name: string;
      options: DataGridProperties;
      changeRows: (instance: DataGridInstance) => Promise<void>;
    }>([
      {
        name: 'a removed row above it',
        options: { columns: ['id', 'name'] },
        changeRows: async (instance): Promise<void> => { await instance.deleteRow(0); },
      },
      {
        name: 'a new row above it that moves away',
        options: {
          columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
          onInitNewRow: (e): void => { e.data = { id: 10, name: 'Item 9' }; },
        },
        changeRows: async (instance): Promise<void> => { await instance.addRow(); },
      },
      {
        name: 'a removed row above it and a new row that gets a new key above it',
        options: {
          columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
          onInitNewRow: (e): void => { e.data = { name: 'Item 0' }; },
        },
        changeRows: async (instance): Promise<void> => {
          await instance.addRow();
          await instance.deleteRow(instance.getRowIndexByKey(1));
        },
      },
    ])('should keep the focused cell on its saved row when the save only shifts that row ($name)', async ({ options, changeRows }) => {
      const { instance, component } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        ...options,
        editing: {
          mode: 'batch',
          allowAdding: true,
          allowDeleting: true,
          allowUpdating: true,
          newRowPosition: 'first',
          startEditAction: 'dblClick',
        },
      });

      await changeRows(instance);
      await flushAsync();
      const focusedRowIndex = instance.getRowIndexByKey(2);
      triggerPointerDown(component.getDataCell(focusedRowIndex, 1).getElement() as HTMLElement);
      jest.runAllTimers();
      instance.cellValue(focusedRowIndex, 1, 'Item 2 changed');

      instance.saveEditData().catch(() => {});
      await flushAsync();

      expect(instance.getRowIndexByKey(2)).toBe(focusedRowIndex - 1);
      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: focusedRowIndex - 1, columnIndex: 1 });
    });

    it('should keep the focused cell\'s position when Enter saves a cell whose row moves', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
        editing: { mode: 'cell', allowUpdating: true },
      });

      instance.editCell(0, 1);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'Moved item');

      triggerKeyDown(instance, 'enter', instance.getCellElement(0, 1)?.querySelector('input'));
      await flushAsync();
      jest.runAllTimers();

      expect(instance.getKeyByRowIndex(2)).toBe(1);
      expect(isFocusInsideCell(instance, 0, 1)).toBe(true);
    });

    it.each([false, true])('should keep the focused cell\'s position when Enter saves a row-mode row that moves (repaintChangesOnly: %s)', async (repaintChangesOnly) => {
      const { instance, component } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
        editing: { mode: 'row', allowUpdating: true },
        repaintChangesOnly,
      });

      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      instance.editRow(0);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'Moved item');

      triggerKeyDown(instance, 'enter', instance.getCellElement(0, 1)?.querySelector('input'));
      jest.runAllTimers();
      await flushAsync();
      jest.runAllTimers();

      expect(instance.getKeyByRowIndex(2)).toBe(1);
      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: 0, columnIndex: 1 });
    });

    it('should keep the focused cell when onEditingStart cancels editing while another row is edited', async () => {
      const { instance, component } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        columns: ['id', 'name'],
        editing: { mode: 'batch', allowUpdating: true, startEditAction: 'click' },
        onEditingStart: (e): void => { e.cancel = e.key === 3; },
      });
      const clickCell = (rowIndex: number): void => {
        const cell = component.getDataCell(rowIndex, 1).getElement() as HTMLElement;

        triggerPointerDown(cell);
        eventsEngine.trigger(cell, 'dxclick');
        jest.runAllTimers();
      };

      clickCell(0);
      clickCell(2);

      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: 2, columnIndex: 1 });
    });

    it('should focus the cell whose editing starts when Tab saves a cell whose row moves', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3).map((item) => ({ ...item })),
        columns: ['id', { dataField: 'name', sortOrder: 'asc' }, 'group'],
        editing: { mode: 'cell', allowUpdating: true },
      });

      instance.editCell(0, 1);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'Moved item');

      triggerKeyDown(instance, 'tab', instance.getCellElement(0, 1)?.querySelector('input'));
      await flushAsync();
      jest.runAllTimers();

      expect(instance.getKeyByRowIndex(2)).toBe(1);
      expect(instance.option('editing.editRowKey')).toBe(1);
      expect(instance.option('editing.editColumnName')).toBe('group');
      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: 2, columnIndex: 2 });
    });

    it('should edit and focus the same row when editCell is called while the focused row moves', async () => {
      const { instance } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        columns: ['id', 'name'],
        editing: {
          mode: 'cell', allowAdding: true, allowUpdating: true, newRowPosition: 'first',
        },
        onInitNewRow: (e): void => { e.data.id = 10; },
      });

      await instance.addRow();
      await flushAsync();
      instance.editCell(0, 1);
      jest.runAllTimers();
      instance.cellValue(0, 1, 'New item');

      instance.editCell(1, 1);
      await flushAsync();
      jest.runAllTimers();

      expect(instance.getCellElement(3, 1)?.textContent).toBe('New item');
      expect(instance.option('editing.editRowKey')).toBe(1);
      expect(isFocusInsideCell(instance, 0, 1)).toBe(true);
    });

    const createStoreWithPendingChanges = (): {
      store: CustomStore<Item, number>;
      completeChanges: () => void;
    } => {
      const items = DATA_SOURCE.slice(0, 3).map((item) => ({ ...item }));
      const pendingChanges: (() => void)[] = [];
      const resolveOnComplete = <T>(value: T): Promise<T> => {
        const deferred = Deferred<T>();
        pendingChanges.push(() => { deferred.resolve(value); });
        return deferred.promise();
      };

      return {
        store: new CustomStore<Item, number>({
          key: 'id',
          load: (): Promise<Item[]> => resolveLater(items.slice()),
          insert: (values): Promise<Item> => {
            const item = { ...values, id: items.length + 1 };
            items.push(item);
            return resolveOnComplete(item);
          },
          update: (key, values): Promise<undefined> => {
            const item = items.find(({ id }) => id === key);
            if (item) {
              Object.assign(item, values);
            }

            return resolveOnComplete(undefined);
          },
        }),
        completeChanges: (): void => {
          pendingChanges.splice(0).forEach((completeChange) => { completeChange(); });
        },
      };
    };

    it('should focus the cell whose editing starts after a pending save, even if focus moved meanwhile', async () => {
      const { store, completeChanges } = createStoreWithPendingChanges();
      const instance = await pressTabOnNewRowLastCell({ dataSource: store });

      triggerKeyDown(instance, 'downArrow', document.activeElement);
      jest.runAllTimers();
      completeChanges();
      await flushAsync();
      jest.runAllTimers();

      expect(instance.option('editing.editRowKey')).toBe(1);
      expect(isFocusInsideCell(instance, 0, 0)).toBe(true);
    });

    describe('while a batch save is pending', () => {
      const createGridWithPendingSave = async (): Promise<{
        instance: DataGridInstance;
        component: Awaited<ReturnType<typeof createDataGrid>>['component'];
        completeSave: () => void;
      }> => {
        const { store, completeChanges } = createStoreWithPendingChanges();
        const { instance, component } = await createDataGrid({
          dataSource: store,
          columns: ['id', { dataField: 'name', sortOrder: 'asc' }],
          editing: { mode: 'batch', allowUpdating: true, startEditAction: 'dblClick' },
        });
        await flushAsync();

        instance.cellValue(0, 1, 'Moved item');
        instance.saveEditData().catch(() => {});
        await flushAsync();

        return { instance, component, completeSave: completeChanges };
      };

      it('should keep the focus moved to another row when the save moves rows', async () => {
        const { instance, component, completeSave } = await createGridWithPendingSave();

        triggerPointerDown(component.getDataCell(2, 1).getElement() as HTMLElement);
        jest.runAllTimers();
        completeSave();
        await flushAsync();

        expect(instance.getKeyByRowIndex(2)).toBe(1);
        expect(getKeyboardNavigationController(instance)._focusedCellPosition)
          .toEqual({ rowIndex: 1, columnIndex: 1 });
      });

      it('should keep the focus moved to another row when the save\'s refresh is merged with other changes', async () => {
        const { instance, component, completeSave } = await createGridWithPendingSave();

        triggerPointerDown(component.getDataCell(2, 1).getElement() as HTMLElement);
        jest.runAllTimers();
        instance.beginUpdate();
        completeSave();
        await flushAsync();
        instance.repaintRows([0]);
        instance.endUpdate();
        await flushAsync();

        expect(instance.getKeyByRowIndex(2)).toBe(1);
        expect(getKeyboardNavigationController(instance)._focusedCellPosition)
          .toEqual({ rowIndex: 1, columnIndex: 1 });
      });

      it.each<{
        name: string;
        save: (instance: DataGridInstance, completeSave: () => void) => Promise<void>;
      }>([
        {
          name: 'a save',
          save: async (instance, completeSave): Promise<void> => {
            completeSave();
            await flushAsync();
          },
        },
        {
          name: 'a save merged with other changes',
          save: async (instance, completeSave): Promise<void> => {
            instance.beginUpdate();
            completeSave();
            await flushAsync();
            instance.repaintRows([0]);
            instance.endUpdate();
            await flushAsync();
          },
        },
      ])('should not move the focused cell when a refresh follows $name', async ({ save }) => {
        const { instance, component, completeSave } = await createGridWithPendingSave();

        triggerPointerDown(component.getDataCell(2, 1).getElement() as HTMLElement);
        jest.runAllTimers();
        await save(instance, completeSave);
        instance.columnOption('name', 'sortOrder', undefined);
        await flushAsync();

        expect(instance.getKeyByRowIndex(2)).toBe(3);
        expect(getKeyboardNavigationController(instance)._focusedCellPosition)
          .toEqual({ rowIndex: 1, columnIndex: 1 });
      });

      it('should not move the focused cell when another refresh repaints the rows', async () => {
        const { instance, component, completeSave } = await createGridWithPendingSave();

        triggerPointerDown(component.getDataCell(2, 1).getElement() as HTMLElement);
        jest.runAllTimers();
        instance.columnOption('name', 'sortOrder', 'desc');
        await flushAsync();

        expect(instance.getKeyByRowIndex(1)).toBe(3);
        expect(getKeyboardNavigationController(instance)._focusedCellPosition)
          .toEqual({ rowIndex: 2, columnIndex: 1 });

        completeSave();
        await flushAsync();
      });
    });

    it('should save rows whose keys can\'t be serialized to JSON', async () => {
      const { instance, component } = await createDataGrid({
        dataSource: [{ id: BigInt(1), name: 'Item 1' }, { id: BigInt(2), name: 'Item 2' }],
        columns: ['name'],
        editing: { mode: 'batch', allowUpdating: true, startEditAction: 'dblClick' },
      });

      triggerPointerDown(component.getDataCell(1, 0).getElement() as HTMLElement);
      jest.runAllTimers();
      instance.cellValue(0, 0, 'Changed item');
      instance.saveEditData().catch(() => {});
      await flushAsync();

      expect(instance.hasEditData()).toBe(false);
      expect(instance.cellValue(0, 0)).toBe('Changed item');
    });

    it('should keep the focused cell\'s position when a save refreshes rows that share a key', async () => {
      const { instance, component } = await createDataGrid({
        dataSource: [
          { name: 'Item 1', value: 1 },
          { name: 'Item 1', value: 1 },
          { name: 'Item 2', value: 2 },
        ],
        keyExpr: undefined,
        columns: ['name', 'value'],
        editing: { mode: 'batch', allowUpdating: true, startEditAction: 'dblClick' },
      });

      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      jest.runAllTimers();
      instance.cellValue(2, 'value', 20);
      instance.saveEditData().catch(() => {});
      await flushAsync();

      expect(instance.cellValue(2, 'value')).toBe(20);
      expect(getKeyboardNavigationController(instance)._focusedCellPosition)
        .toEqual({ rowIndex: 0, columnIndex: 1 });
    });
  });

  describe('command shortcuts pressed with editOnKeyPress (T1337924)', () => {
    const COMMAND_SHORTCUT_CASES = ['c', 'v', 'x', 'z'].flatMap(
      (keyName) => COMMAND_MODIFIERS.map((modifier) => ({ keyName, ...modifier })),
    );

    const focusEditableCell = async (): Promise<DataGridInstance> => {
      const { instance, component } = await createDataGrid({
        dataSource: DATA_SOURCE.slice(0, 3),
        keyExpr: 'id',
        columns: ['id', 'name'],
        editing: { mode: 'cell', allowUpdating: true },
        keyboardNavigation: { editOnKeyPress: true },
      });
      triggerPointerDown(component.getDataCell(0, 1).getElement() as HTMLElement);
      jest.runAllTimers();

      return instance;
    };

    it('should start editing the focused cell on c pressed', async () => {
      const instance = await focusEditableCell();

      triggerKeyDown(instance, 'c');
      jest.runAllTimers();

      expect(instance.getController('editing').isEditing()).toBe(true);
    });

    it.each(COMMAND_SHORTCUT_CASES)(
      'should not start editing on $modifierName+$keyName pressed',
      async ({ keyName, modifiers }) => {
        const instance = await focusEditableCell();

        const { preventDefault, stopPropagation } = triggerKeyDown(
          instance,
          keyName,
          undefined,
          modifiers,
        );
        jest.runAllTimers();

        expect(instance.getController('editing').isEditing()).toBe(false);
        expect(preventDefault).toHaveBeenCalledTimes(0);
        expect(stopPropagation).toHaveBeenCalledTimes(0);
      },
    );
  });

  describe('editor focus after editing starts in row mode', () => {
    const createRowEditingGrid = (
      options: DataGridProperties = {},
    ): ReturnType<typeof createDataGrid> => createDataGrid({
      dataSource: DATA_SOURCE.slice(0, 3),
      keyExpr: 'id',
      columns: ['id', 'name'],
      editing: { mode: 'row', allowUpdating: true },
      ...options,
    });

    const getEditor = (
      instance: DataGridInstance,
      rowIndex: number,
      columnIndex: number,
    ): Element | null | undefined => instance.getCellElement(rowIndex, columnIndex)?.querySelector('.dx-texteditor-input');

    it('the editor of the focused cell gets focus', async () => {
      const { instance } = await createRowEditingGrid();
      triggerPointerDown(instance.getCellElement(1, 1) as HTMLElement);
      jest.runAllTimers();

      instance.editRow(1);
      jest.runAllTimers();

      expect(document.activeElement).toBe(getEditor(instance, 1, 1));
    });

    it('the editor of the focused cell gets focus when the rows are scrolled', async () => {
      const { instance } = await createRowEditingGrid({
        dataSource: Array.from({ length: 200 }, (_, index) => ({ id: index, name: `Row ${index}` })),
        height: 400,
        scrolling: { mode: 'virtual' },
      });
      const dataController = instance.getController('data');
      // @ts-expect-error
      dataController.setViewportPosition(60);
      jest.runAllTimers();
      expect(dataController.getRowIndexOffset()).toBeGreaterThan(0);

      triggerPointerDown(instance.getCellElement(1, 1) as HTMLElement);
      jest.runAllTimers();

      instance.editRow(1);
      jest.runAllTimers();

      expect(document.activeElement).toBe(getEditor(instance, 1, 1));
    });

    it('the first editor gets focus when the edit command cell is focused', async () => {
      const { instance } = await createRowEditingGrid();
      instance.focus(instance.getCellElement(1, 2) as HTMLElement);
      jest.runAllTimers();

      instance.option('editing.editRowKey', 2);
      jest.runAllTimers();

      expect(document.activeElement).toBe(getEditor(instance, 1, 0));
    });

    it('the first editor gets focus when keyboard navigation is disabled', async () => {
      const { instance } = await createRowEditingGrid({ keyboardNavigation: { enabled: false } });
      instance.focus(instance.getCellElement(1, 1) as HTMLElement);
      jest.runAllTimers();

      instance.editRow(1);
      jest.runAllTimers();

      expect(document.activeElement).toBe(getEditor(instance, 1, 0));
    });
  });
});
