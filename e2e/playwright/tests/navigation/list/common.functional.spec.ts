import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { dragToOffset } from '../../../helpers/dragUtils';
import List from '../../../models/list';

test.describe('List', () => {
  test('Should focus first item after changing selection mode (T811770)', async ({ page }) => {
    await createWidget(page, 'dxList', {
      items: ['item1', 'item2', 'item3'],
      showSelectionControls: true,
      selectionMode: 'all',
    });

    const list = new List(page, DEFAULT_SELECTOR);
    const { selectAll } = list;
    const firstItemRadioButton = list.getItem().radioButton;

    await list.focus();

    await selectAll.checkBox.expectFocused();

    await list.option('selectionMode', 'single');

    await list.focus();

    await firstItemRadioButton.expectFocused();
  });

  test('There is hover class in hovered list item (T1110076)', async ({ page }) => {
    await createWidget(page, 'dxList', {
      items: ['item1', 'item2', 'item3'],
      selectionMode: 'single',
    });

    const list = new List(page, DEFAULT_SELECTOR);
    const firstItem = list.getItem(0);

    await firstItem.element.dispatchEvent('mousedown');
    await list.repaint();
    await firstItem.element.dispatchEvent('mouseup');

    const secondItem = list.getItem(1);

    await secondItem.expectHovered(false);
    await secondItem.element.hover();
    await secondItem.expectHovered();
  });

  test('List selection should work with keyboard arrows (T718398)', async ({ page }) => {
    await createWidget(page, 'dxList', {
      items: ['item1', 'item2', 'item3'],
      showSelectionControls: true,
      selectionMode: 'all',
    });

    const list = new List(page, DEFAULT_SELECTOR);
    const firstItemCheckBox = list.getItem().checkBox;
    const secondItemCheckBox = list.getItem(1).checkBox;
    const thirdItemCheckBox = list.getItem(2).checkBox;
    const { selectAll } = list;
    const selectAllCheckBox = selectAll.checkBox;

    await list.focus();

    await selectAllCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await selectAllCheckBox.expectFocused(false);
    await firstItemCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await firstItemCheckBox.expectFocused(false);
    await secondItemCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await secondItemCheckBox.expectFocused(false);
    await thirdItemCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await thirdItemCheckBox.expectFocused(false);
    await selectAllCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await selectAllCheckBox.expectFocused(false);
    await firstItemCheckBox.expectFocused();

    await page.keyboard.press('ArrowUp');
    await firstItemCheckBox.expectFocused(false);
    await selectAll.expectFocused();

    await page.keyboard.press('ArrowUp');
    await selectAllCheckBox.expectFocused(false);
    await thirdItemCheckBox.expectFocused();

    await page.keyboard.press('ArrowUp');
    await thirdItemCheckBox.expectFocused(false);
    await secondItemCheckBox.expectFocused();

    await page.keyboard.press('Tab');
    await selectAllCheckBox.expectFocused(false);
    await secondItemCheckBox.expectFocused(false);
  });

  test('Should save focused checkbox', async ({ page }) => {
    await createWidget(page, 'dxList', {
      items: ['item1', 'item2', 'item3'],
      showSelectionControls: true,
      selectionMode: 'all',
    });

    const list = new List(page, DEFAULT_SELECTOR);
    const secondItemCheckBox = list.getItem(1).checkBox;
    const selectAllCheckBox = list.selectAll.checkBox;

    await list.focus();

    await selectAllCheckBox.expectFocused();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await secondItemCheckBox.expectFocused();
    await selectAllCheckBox.expectFocused(false);

    await page.keyboard.press('Shift+Tab');
    await secondItemCheckBox.expectFocused(false);
    await selectAllCheckBox.expectFocused(false);

    await page.keyboard.press('Tab');
    await secondItemCheckBox.expectFocused();
    await selectAllCheckBox.expectFocused(false);

    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await selectAllCheckBox.expectFocused();
    await secondItemCheckBox.expectFocused(false);

    await page.keyboard.press('Shift+Tab');
    await secondItemCheckBox.expectFocused(false);
    await selectAllCheckBox.expectFocused(false);

    await page.keyboard.press('Tab');
    await selectAllCheckBox.expectFocused();
    await secondItemCheckBox.expectFocused(false);
  });

  test('Grouped List with nested List should able to reorder items (T845082)', async ({ page }) => {
    await createWidget(page, 'dxList', () => ({
      dataSource: {
        store: [
          { group: 'group1', text: 'value11' },
          {
            group: 'group1',
            text: 'value12',
            template: (_data: unknown, _index: number, element: JQuery) => ($('<div>').appendTo(element) as any).dxList({
              items: ['value121', 'value122', 'value123'],
              itemTemplate: (data: string, _itemIndex: number, itemElement: JQuery) => {
                $(itemElement)
                  .text(data)
                  .parent()
                  .addClass('nested-item');
              },
            }),
          },
          { group: 'group1', text: 'value13' },
        ],
        group: 'group',
      },
      itemDragging: {
        allowReordering: true,
      },
      collapsibleGroups: true,
      grouped: true,
    }));

    const list = new List(page, DEFAULT_SELECTOR);
    const group = list.getGroup();

    await expect(group.getItem(0).element).toHaveText('value11');

    const secondItemHeight = await group.getItem(1).element
      .evaluate((element) => element.clientHeight);

    await dragToOffset(page, group.getItem().reorderHandle, 0, secondItemHeight);
    await expect(group.getItem(1).element).toHaveText('value11');
  });

  test('Disabled item should be focused on tab press to match accessibility criteria', async ({ page }) => {
    await createWidget(page, 'dxList', {
      dataSource: [{ text: 'item1' }, { text: 'item2' }],
      searchEnabled: true,
    });

    const list = new List(page, DEFAULT_SELECTOR);
    const { searchInput } = list;
    const firstItem = list.getItem();
    const secondItem = list.getItem(1);

    await searchInput.click();
    await page.keyboard.press('Tab');
    await firstItem.expectFocused();
    await secondItem.expectFocused(false);

    await list.option('items[0].disabled', true);

    await firstItem.expectDisabled();

    await searchInput.click();
    await page.keyboard.press('Tab');
    await firstItem.expectFocused();
    await secondItem.expectFocused(false);
  });
});
