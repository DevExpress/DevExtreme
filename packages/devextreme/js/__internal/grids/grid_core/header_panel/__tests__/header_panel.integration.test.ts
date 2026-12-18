import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';

import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '../../__tests__/__mock__/helpers/utils';
import type { ToolbarItem } from '../types';

const getHeaderPanel = (instance): any => instance.getView('headerPanel');

describe('HeaderPanel', () => {
  beforeEach(() => {
    beforeTest();
  });
  afterEach(afterTest);

  describe('refreshToolbarByItem', () => {
    const customItem: ToolbarItem = {
      text: 'Custom',
      location: 'after',
      name: 'customButton',
    };

    it('should call _invalidate when the item is registered but has not been rendered', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => customItem);
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      headerPanel.refreshToolbarByItem('customButton');

      expect(invalidateSpy).toHaveBeenCalled();
    });

    it('should call _invalidate when the item was rendered and is hidden since', async () => {
      let isShown = true;
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => (isShown ? customItem : undefined));
      headerPanel.render();
      isShown = false;
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      headerPanel.refreshToolbarByItem('customButton');

      expect(invalidateSpy).toHaveBeenCalled();
    });

    it('should not call _invalidate when the item is hidden before and after', async () => {
      let isShown = true;
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => (isShown ? customItem : undefined));
      headerPanel.render();
      isShown = false;
      headerPanel.render();
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      headerPanel.refreshToolbarByItem('customButton');

      expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it('should not call _invalidate while the provider returns nothing before and after', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => undefined);
      headerPanel.render();
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      headerPanel.refreshToolbarByItem('customButton');

      expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it('should keep the rendered item names when a toolbar item is replaced by index', async () => {
      let isShown = true;
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        toolbar: { items: [{ name: 'customButton' }] },
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => (isShown ? customItem : undefined));
      headerPanel.render();
      isShown = false;
      instance.option('toolbar.items[0]', { name: 'customButton', text: 'Replaced' });
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      headerPanel.refreshToolbarByItem('customButton');

      expect(invalidateSpy).toHaveBeenCalled();
    });
  });

  describe('when a toolbar item is replaced by index', () => {
    it('should fire renderCompleted once', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        toolbar: { items: [{ name: 'customButton', text: 'Custom' }] },
      });
      const onRenderCompleted = jest.fn();
      getHeaderPanel(instance).renderCompleted.add(onRenderCompleted);

      instance.option('toolbar.items[0]', { name: 'customButton', text: 'Replaced' });

      expect(onRenderCompleted).toHaveBeenCalledTimes(1);
    });
  });

  describe('registerToolbarItem', () => {
    it('should build the item on every render', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);
      let text = 'First';

      headerPanel.registerToolbarItem('customButton', () => ({ text, location: 'after' }));
      headerPanel.render();
      text = 'Second';
      headerPanel.render();

      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items ?? [];

      expect(toolbarItems).toEqual([
        expect.objectContaining({ name: 'customButton', text: 'Second' }),
      ]);
    });

    it('should leave the item out while the provider returns nothing', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customButton', () => undefined);
      headerPanel.render();

      expect(headerPanel._toolbarOptions?.items).toEqual([]);
    });
  });

  describe('_sortToolbarItems', () => {
    it('should sort items by sortIndex ascending', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('c', () => ({
        text: 'C', name: 'c', sortIndex: 30, location: 'after',
      }));
      headerPanel.registerToolbarItem('a', () => ({
        text: 'A', name: 'a', sortIndex: 10, location: 'after',
      }));
      headerPanel.registerToolbarItem('b', () => ({
        text: 'B', name: 'b', sortIndex: 20, location: 'after',
      }));

      headerPanel.render();
      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items;

      const names = toolbarItems?.map((item) => item.name);
      expect(names).toEqual(['a', 'b', 'c']);
    });

    it('should treat missing sortIndex as 0', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('withIndex', () => ({
        text: 'With', name: 'withIndex', sortIndex: 10, location: 'after',
      }));
      headerPanel.registerToolbarItem('noIndex', () => ({
        text: 'No', name: 'noIndex', location: 'before',
      }));

      headerPanel.render();
      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items;

      const names = toolbarItems?.map((item) => item.name);
      expect(names).toEqual(['noIndex', 'withIndex']);
    });

    it('should not mutate the original items array', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('b', () => ({
        text: 'B', name: 'b', sortIndex: 20, location: 'after',
      }));
      headerPanel.registerToolbarItem('a', () => ({
        text: 'A', name: 'a', sortIndex: 10, location: 'after',
      }));

      const itemsBefore = headerPanel._getToolbarItems();
      const firstItemNameBefore = itemsBefore[0].name;

      headerPanel.render();

      const itemsAfter = headerPanel._getToolbarItems();
      expect(itemsAfter[0].name).toBe(firstItemNameBefore);
    });
  });

  describe('_getToolbarItems', () => {
    it('should return empty array when no items registered', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      const headerPanel = getHeaderPanel(instance);

      expect(headerPanel._getToolbarItems()).toEqual([]);
    });
  });

  describe('items of features and registered items combined', () => {
    it('should include a registered item next to the items of enabled features', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        editing: { allowAdding: true },
      });

      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customItem', () => ({
        text: 'Custom',
        name: 'customItem',
        location: 'after',
        sortIndex: 100,
      }));

      const items: ToolbarItem[] = headerPanel._getToolbarItems();
      const names = items.map((i) => i.name);

      expect(names).toContain('addRowButton');
      expect(names).toContain('customItem');
    });

    it('should sort feature items and registered items together by sortIndex', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        editing: { allowAdding: true },
        searchPanel: { visible: true },
      });

      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('middleItem', () => ({
        text: 'Middle',
        name: 'middleItem',
        location: 'after',
        sortIndex: 45,
      }));

      headerPanel.render();

      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items ?? [];
      const names = toolbarItems.map((i) => i.name);

      const addRowIdx = names.indexOf('addRowButton');
      const middleIdx = names.indexOf('middleItem');
      const searchIdx = names.indexOf('searchPanel');

      expect(addRowIdx).toBeGreaterThanOrEqual(0);
      expect(middleIdx).toBeGreaterThanOrEqual(0);
      expect(searchIdx).toBeGreaterThanOrEqual(0);

      expect(addRowIdx).toBeLessThan(middleIdx);
      expect(middleIdx).toBeLessThan(searchIdx);
    });
  });
});
