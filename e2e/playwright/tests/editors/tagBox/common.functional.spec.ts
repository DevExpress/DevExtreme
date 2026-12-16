import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TagBox from '../../../models/tagBox';

const pressKey = async (page: Page, key: string, times = 1): Promise<void> => {
  for (let index = 0; index < times; index += 1) {
    await page.keyboard.press(key);
  }
};

test.describe('TagBox', () => {
  test('Keyboard navigation should work then tagBox is focused or list is focused', async ({ page }) => {
    await createWidget(page, 'dxTagBox', {
      items: ['item1', 'item2', 'item3'],
      showSelectionControls: true,
      applyValueMode: 'useButtons',
    });

    const tagBox = new TagBox(page, DEFAULT_SELECTOR);

    await tagBox.element.click();

    await tagBox.expectFocused();
    await expect.poll(() => tagBox.isOpened()).toBe(true);

    const list = await tagBox.getList();
    const selectAllCheckBox = list.selectAll.checkBox;
    const firstItemCheckBox = list.getItem().checkBox;
    const secondItemCheckBox = list.getItem(1).checkBox;
    const thirdItemCheckBox = list.getItem(2).checkBox;

    // List is focused
    await pressKey(page, 'Tab');
    await selectAllCheckBox.expectFocused();
    await pressKey(page, 'ArrowDown', 3);
    await thirdItemCheckBox.expectFocused();
    await pressKey(page, 'ArrowDown');
    await selectAllCheckBox.expectFocused();
    await pressKey(page, 'ArrowUp', 3);
    await firstItemCheckBox.expectFocused();
    await firstItemCheckBox.expectChecked(false);
    await pressKey(page, 'Space');
    await firstItemCheckBox.expectChecked();
    await pressKey(page, 'Enter');
    await firstItemCheckBox.expectChecked(false);

    // TagBox is focused
    await pressKey(page, 'Shift+Tab');
    await tagBox.expectFocused();
    await pressKey(page, 'ArrowDown');
    await secondItemCheckBox.expectFocused();
    await pressKey(page, 'ArrowDown', 2);
    await selectAllCheckBox.expectFocused();
    await pressKey(page, 'ArrowUp', 3);
    await firstItemCheckBox.expectFocused();
    await firstItemCheckBox.expectChecked(false);
    await pressKey(page, 'Space');
    await firstItemCheckBox.expectChecked();
    await pressKey(page, 'Enter');
    await firstItemCheckBox.expectChecked(false);
  });

  test('Select all checkbox should be focused by tab and closed by escape (T389453)', async ({ page }) => {
    await createWidget(page, 'dxTagBox', {
      items: ['item1', 'item2', 'item3'],
      showSelectionControls: true,
      applyValueMode: 'useButtons',
    });

    const tagBox = new TagBox(page, DEFAULT_SELECTOR);

    await tagBox.element.click();

    await tagBox.expectFocused();
    await expect.poll(() => tagBox.isOpened()).toBe(true);

    const list = await tagBox.getList();
    const selectAllCheckBox = list.selectAll.checkBox;

    await pressKey(page, 'Tab');
    await tagBox.expectFocused(false);
    await selectAllCheckBox.expectFocused();

    await pressKey(page, 'Shift+Tab');
    await tagBox.expectFocused();
    await selectAllCheckBox.expectFocused(false);

    await pressKey(page, 'Tab');
    await tagBox.expectFocused(false);
    await selectAllCheckBox.expectFocused();

    await pressKey(page, 'Escape');

    await tagBox.expectFocused();
    await expect.poll(() => tagBox.isOpened()).toBe(false);
  });
});
