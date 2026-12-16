import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import type { RovingTabIndexComponent } from './roving_tab_index';
import { RovingTabIndex } from './roving_tab_index';

const createComponent = (
  container: HTMLElement,
  tabindex: number | undefined = undefined,
): RovingTabIndexComponent => ({
  option: ((optionName?: string) => {
    if (optionName === undefined) {
      return { tabindex };
    }

    return optionName === 'tabindex' ? tabindex : undefined;
  }) as RovingTabIndexComponent['option'],
  element: () => container,
});

describe('RovingTabIndex', () => {
  let container: HTMLElement = document.createElement('div');
  let items: HTMLElement[] = [];

  const createItems = (count: number): HTMLElement[] => {
    container.innerHTML = '';

    return Array.from({ length: count }, () => {
      const item = document.createElement('div');
      container.appendChild(item);

      return item;
    });
  };

  const createHelper = (
    options: Partial<{
      tabindex: number;
      scrollToItem: (item: HTMLElement) => void;
      getItemId: (item: HTMLElement) => string | undefined;
    }> = {},
  ): RovingTabIndex => new RovingTabIndex({
    component: createComponent(container, options.tabindex),
    getItems: () => items,
    scrollToItem: options.scrollToItem,
    getItemId: options.getItemId,
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    items = createItems(3);
  });

  afterEach(() => {
    container.remove();
  });

  describe('updateTabIndexes', () => {
    it('should make the first item the single tab stop by default', () => {
      const helper = createHelper();

      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });

    it('should use the component tabindex option for the focused item', () => {
      const helper = createHelper({ tabindex: 5 });

      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['5', '-1', '-1']);
    });

    it('should keep the focused item as the tab stop', () => {
      const helper = createHelper();
      helper.focusItem(2);

      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);
    });

    it('should clamp the focused index when items shrink', () => {
      const helper = createHelper();
      helper.focusItem(2);

      items = createItems(2);
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0']);
      expect(helper.getFocusedItemIndex()).toBe(1);
    });

    it('should do nothing when there are no items', () => {
      const helper = createHelper();
      items = [];

      expect(() => helper.updateTabIndexes()).not.toThrow();
      expect(helper.getFocusedItemIndex()).toBe(-1);
      expect(helper.getFocusedItem()).toBeUndefined();
    });
  });

  describe('focusItem', () => {
    it('should focus the item by index and move the tab stop', () => {
      const helper = createHelper();

      helper.focusItem(1);

      expect(document.activeElement).toBe(items[1]);
      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
      expect(helper.getFocusedItem()).toBe(items[1]);
    });

    it('should focus the item by element', () => {
      const helper = createHelper();

      helper.focusItem(items[2]);

      expect(document.activeElement).toBe(items[2]);
      expect(helper.getFocusedItemIndex()).toBe(2);
    });

    it('should scroll the item into view', () => {
      const scrollToItem = jest.fn();
      const helper = createHelper({ scrollToItem });

      helper.focusItem(1);

      expect(scrollToItem).toHaveBeenCalledTimes(1);
      expect(scrollToItem).toHaveBeenCalledWith(items[1]);
    });

    it('should ignore an out of range index', () => {
      const helper = createHelper();
      helper.focusItem(1);

      helper.focusItem(10);

      expect(helper.getFocusedItemIndex()).toBe(1);
    });

    it('should ignore a foreign element', () => {
      const helper = createHelper();
      helper.focusItem(1);

      helper.focusItem(document.createElement('div'));

      expect(helper.getFocusedItemIndex()).toBe(1);
    });
  });

  describe('handleFocusIn', () => {
    it('should move the tab stop to the item focused from outside', () => {
      const helper = createHelper();
      helper.updateTabIndexes();

      helper.handleFocusIn(items[2]);

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);
      expect(helper.getFocusedItemIndex()).toBe(2);
    });

    it('should ignore a foreign element', () => {
      const helper = createHelper();
      helper.updateTabIndexes();

      helper.handleFocusIn(document.createElement('div'));

      expect(helper.getFocusedItemIndex()).toBe(0);
    });
  });

  describe('reset', () => {
    it('should move the tab stop back to the first item', () => {
      const helper = createHelper();
      helper.focusItem(2);

      helper.reset();
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });
  });

  describe('containsActiveElement', () => {
    it('should detect focus on an item and on its content', () => {
      const helper = createHelper();
      const content = document.createElement('button');
      items[1].appendChild(content);

      expect(helper.containsActiveElement()).toBe(false);

      helper.focusItem(1);
      expect(helper.containsActiveElement()).toBe(true);

      content.focus();
      expect(helper.containsActiveElement()).toBe(true);
    });

    describe('in a shadow root', () => {
      let host = document.createElement('div');

      beforeEach(() => {
        host = document.createElement('div');
        document.body.appendChild(host);
        host.attachShadow({ mode: 'open' }).appendChild(container);
      });

      afterEach(() => {
        host.remove();
      });

      it('should detect focus on an item', () => {
        const helper = createHelper();

        helper.focusItem(1);

        expect(helper.containsActiveElement()).toBe(true);
      });
    });
  });

  describe('refocusFocusedItem', () => {
    it('should focus the roving item after items are re-created', () => {
      const helper = createHelper();
      helper.focusItem(1);

      items = createItems(3);
      helper.updateTabIndexes();
      helper.refocusFocusedItem();

      expect(document.activeElement).toBe(items[1]);
    });
  });

  describe('item identity', () => {
    const getItemId = (item: HTMLElement): string | undefined => item.dataset.id;

    const createIdentifiedItems = (ids: string[]): HTMLElement[] => {
      const created = createItems(ids.length);
      created.forEach((item, index) => {
        item.dataset.id = ids[index];
      });

      return created;
    };

    it('should keep the tab stop on the same logical item when items shift', () => {
      items = createIdentifiedItems(['a', 'b', 'c']);
      const helper = createHelper({ getItemId });
      helper.focusItem(1);

      // Simulates a virtual scrolling re-render that re-slices the pages.
      items = createIdentifiedItems(['b', 'c', 'd']);
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
      expect(helper.getFocusedItem()).toBe(items[0]);
    });

    it('should refocus the same logical item after items shift', () => {
      items = createIdentifiedItems(['a', 'b', 'c']);
      const helper = createHelper({ getItemId });
      helper.focusItem(1);

      items = createIdentifiedItems(['c', 'a', 'b']);
      helper.updateTabIndexes();
      helper.refocusFocusedItem();

      expect(document.activeElement).toBe(items[2]);
    });

    it('should track identity of an item focused from outside', () => {
      items = createIdentifiedItems(['a', 'b', 'c']);
      const helper = createHelper({ getItemId });
      helper.handleFocusIn(items[2]);

      items = createIdentifiedItems(['c', 'a', 'b']);
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });

    it('should fall back to the stored index when the focused item is gone', () => {
      items = createIdentifiedItems(['a', 'b', 'c']);
      const helper = createHelper({ getItemId });
      helper.focusItem(1);

      items = createIdentifiedItems(['x', 'y', 'z']);
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    });

    it('should forget the identity on reset', () => {
      items = createIdentifiedItems(['a', 'b', 'c']);
      const helper = createHelper({ getItemId });
      helper.focusItem(2);

      helper.reset();
      items = createIdentifiedItems(['c', 'a', 'b']);
      helper.updateTabIndexes();

      expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });
  });
});
