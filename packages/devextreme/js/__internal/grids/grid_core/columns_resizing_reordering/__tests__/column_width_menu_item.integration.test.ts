import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { PositionConfig } from '@js/common/core/animation';
import $ from '@js/core/renderer';
import type { ItemClickEvent } from '@js/ui/context_menu';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import {
  openContextMenu, openHeaderContextMenu,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/context_menu';
import {
  afterTest, beforeTest, createDataGrid, flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { GridContextMenuItem } from '@ts/grids/grid_core/views/types';
import { PopupModel } from '@ts/ui/__tests__/__mock__/model/popup';

const ITEM_NAME = 'columnWidth';
const DATA = [{
  id: 1, a: 'a', b: 'b', c: 'c',
}];

const findColumnWidthItem = (items: GridContextMenuItem[]): GridContextMenuItem | undefined => (
  items.find(({ name }) => name === ITEM_NAME)
);

const createGrid = (options: DataGridProperties): ReturnType<typeof createDataGrid> => (
  createDataGrid({
    dataSource: DATA,
    allowColumnResizing: true,
    columns: ['a', 'b', 'c'],
    ...options,
  })
);

describe('"Column width" context menu item', () => {
  beforeEach(beforeTest);

  afterEach(() => {
    afterTest();
    jest.restoreAllMocks();
  });

  describe('position', () => {
    it('should be between the "Move to the right" and "Set Fixed Position" items', async () => {
      const { instance } = await createGrid({
        allowColumnReordering: true,
        columnFixing: { enabled: true },
      });

      const items = openHeaderContextMenu(instance, 'A');
      const index = items.findIndex(({ name }) => name === ITEM_NAME);

      expect(items[index - 1]?.text).toBe('Move to the right');
      expect(items[index]?.beginGroup).toBeFalsy();
      expect(items[index + 1]?.text).toBe('Set Fixed Position');
    });

    it('should begin a group when there are no "Move" items', async () => {
      const { instance } = await createGrid({ allowColumnReordering: false });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'A'))?.beginGroup).toBe(true);
    });
  });

  describe('visibility', () => {
    it('should be shown when only the column allows resizing', async () => {
      const { instance } = await createGrid({
        allowColumnResizing: false,
        columnResizingMode: 'widget',
        columns: [{ dataField: 'a', allowResizing: true }, 'b'],
      });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'A'))).toBeDefined();
    });

    it('should not be added when the column has allowResizing: false', async () => {
      const { instance } = await createGrid({ columns: [{ dataField: 'a', allowResizing: false }, 'b'] });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'A'))).toBeUndefined();
    });

    it('should be added for nested columns but not for their band column', async () => {
      const { instance } = await createGrid({ columns: [{ caption: 'Band', columns: ['a', 'b'] }, 'c'] });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'Band'))).toBeUndefined();
      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'A'))).toBeDefined();
    });

    it('should not be added for the expand column', async () => {
      const { instance } = await createGrid({ columns: [{ dataField: 'a', groupIndex: 0 }, 'b', 'c'] });

      const items = openContextMenu(instance, document.querySelector('.dx-header-row > .dx-command-expand'));

      expect(findColumnWidthItem(items)).toBeUndefined();
    });

    it('should not be added in the adaptive detail row', async () => {
      // JSDOM has no layout: without client rects the grid isn't :visible and hides no columns
      jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);

      const { instance } = await createGrid({
        width: 150,
        columnWidth: 60,
        columnHidingEnabled: true,
        columns: ['a', 'b', { dataField: 'c', hidingPriority: 0 }],
      });
      await flushAsync();

      instance.expandAdaptiveDetailRow(1);
      await flushAsync();

      const items = openContextMenu(
        instance,
        document.querySelector('.dx-adaptive-detail-row .dx-field-item-label'),
      );

      expect(items.map(({ value }) => value)).toContain('asc');
      expect(findColumnWidthItem(items)).toBeUndefined();
    });
  });

  describe('disabled state', () => {
    it('should be disabled for the last column only in nextColumn mode', async () => {
      const { instance } = await createGrid({ columnResizingMode: 'nextColumn' });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'A'))).toMatchObject({ disabled: false });
      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'B'))).toMatchObject({ disabled: false });
      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'C'))).toMatchObject({ disabled: true });
    });

    it('should be enabled for the last column in widget mode', async () => {
      const { instance } = await createGrid({ columnResizingMode: 'widget' });

      expect(findColumnWidthItem(openHeaderContextMenu(instance, 'C'))).toMatchObject({ disabled: false });
    });
  });

  describe('click', () => {
    const clickItem = (item: GridContextMenuItem | undefined): void => {
      item?.onItemClick?.({} as ItemClickEvent);
      jest.runAllTimers();
    };

    const getPopupPosition = (): PositionConfig => new PopupModel()
      .getInstance()
      .option('position') as PositionConfig;

    const getPopupTarget = (): Element => $(getPopupPosition().of as Element).get(0);

    it('should open the popup', async () => {
      const { instance } = await createGrid({});
      const popup = new PopupModel();
      const item = findColumnWidthItem(openHeaderContextMenu(instance, 'A'));

      expect(popup.isVisible()).toBe(false);

      clickItem(item);

      expect(popup.isVisible()).toBe(true);
      expect(popup.getOverlayContent().textContent).toContain('Column width');
    });

    it('should attach the popup to the header cell of the clicked column', async () => {
      const { component, instance } = await createGrid({});

      clickItem(findColumnWidthItem(openHeaderContextMenu(instance, 'A')));
      expect(getPopupTarget()).toBe(component.getHeaderCells()[0]);

      clickItem(findColumnWidthItem(openHeaderContextMenu(instance, 'B')));
      expect(getPopupTarget()).toBe(component.getHeaderCells()[1]);
    });

    it('should attach the popup to the header cell of a column nested in a band', async () => {
      const { component, instance } = await createGrid({
        columns: ['c', { caption: 'Band', columns: ['a', 'b'] }],
      });

      clickItem(findColumnWidthItem(openHeaderContextMenu(instance, 'B')));

      expect(getPopupTarget()).toBe(component.getHeaderCells(1)[1]);
    });

    it('should attach the popup to the current header cell when headers are re-rendered with the menu open', async () => {
      const { component, instance } = await createGrid({});
      const item = findColumnWidthItem(openHeaderContextMenu(instance, 'B'));
      const initialCell = component.getHeaderCells()[1];

      instance.columnOption('a', 'caption', 'New caption');
      await flushAsync();
      clickItem(item);

      expect(component.getHeaderCells()[1]).not.toBe(initialCell);
      expect(getPopupTarget()).toBe(component.getHeaderCells()[1]);
    });

    it('should not open the popup when the column is hidden with the menu open', async () => {
      const { instance } = await createGrid({});
      const item = findColumnWidthItem(openHeaderContextMenu(instance, 'B'));

      instance.columnOption('b', 'visible', false);
      await flushAsync();
      clickItem(item);

      expect(new PopupModel().isVisible()).toBe(false);
    });

    it.each([
      { rtlEnabled: false, my: 'left top', at: 'left bottom' },
      { rtlEnabled: true, my: 'right top', at: 'right bottom' },
    ])('should align the popup to the start of the header cell when rtlEnabled is $rtlEnabled', async ({ rtlEnabled, my, at }) => {
      const { instance } = await createGrid({ rtlEnabled });

      clickItem(findColumnWidthItem(openHeaderContextMenu(instance, 'A')));

      expect(getPopupPosition()).toMatchObject({ my, at });
    });
  });
});
