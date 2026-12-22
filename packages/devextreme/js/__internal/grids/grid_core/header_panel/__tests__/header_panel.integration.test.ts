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

  describe('sortToolbarItems', () => {
    it('should order the listed items as the predefined toolbar item order of the grid lists them', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('searchPanel', () => ({ text: 'Search', location: 'after' }));
      headerPanel.registerToolbarItem('groupPanel', () => ({ text: 'Group', location: 'after' }));
      headerPanel.render();

      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items ?? [];

      expect(toolbarItems.map((item) => item.name)).toEqual(['groupPanel', 'searchPanel']);
    });
  });

  describe('getToolbarItems', () => {
    it('should return empty array when no items registered', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
      });

      const headerPanel = getHeaderPanel(instance);

      expect(headerPanel.getToolbarItems()).toEqual([]);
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
      }));

      const items: ToolbarItem[] = headerPanel.getToolbarItems();
      const names = items.map((i) => i.name);

      expect(names).toContain('addRowButton');
      expect(names).toContain('customItem');
    });

    it('should put a registered item missing from the predefined toolbar item order after the feature items', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        editing: { allowAdding: true },
        searchPanel: { visible: true },
      });
      const headerPanel = getHeaderPanel(instance);

      headerPanel.registerToolbarItem('customItem', () => ({ text: 'Custom', location: 'after' }));
      headerPanel.render();

      const toolbarItems: ToolbarItem[] = headerPanel._toolbarOptions?.items ?? [];

      expect(toolbarItems.map((item) => item.name)).toEqual(['addRowButton', 'searchPanel', 'customItem']);
    });
  });
});
