import type { Page } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import TreeList from '../../../../models/treeList';

const createTreeList = async (page: Page): Promise<void> => createWidget(page, 'dxTreeList', () => ({
  dataSource: [
    {
      id: 1,
      parentId: 0,
      columnA: 'A_0',
      columnB: 'B_0',
    },
    {
      id: 2,
      parentId: 0,
      columnA: 'A_1',
      columnB: 'B_1',
    },
    {
      id: 3,
      parentId: 0,
      columnA: 'A_2',
      columnB: 'B_2',
    },
  ],
  keyExpr: 'id',
  parentIdExpr: 'parentId',
  columns: [
    {
      type: 'buttons',
      buttons: [
        {
          hint: 'button_1',
          icon: 'edit',
          onClick: (e) => $(e.event!.target).attr('has-been-clicked', 'true'),
        },
        {
          hint: 'button_2',
          icon: 'remove',
        },
      ],
    },
    'id',
    'columnA',
    'columnB',
  ],
  sorting: {
    mode: 'none',
  },
}));

test.describe('Keyboard Navigation - custom buttons', () => {
  test('Custom buttons cell should be focused before custom buttons on tab navigation', async ({ page }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const expectedFocusedCell = treeList.getDataCell(0, 0);
    const cellToStartNavigation = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('Custom buttons cell should be focused after custom buttons on shift+tab reverse navigation', async ({ page }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const expectedFocusedCell = treeList.getDataCell(0, 0);
    const cellToStartNavigation = treeList.getDataCell(0, 1);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('First custom button inside custom buttons cell should be focused on tab navigation', async ({ page }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const customButtonsCell = treeList.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_1');
    const cellToStartNavigation = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expect(expectedFocusedButton).toBeFocused();
  });

  test('Last custom button inside custom buttons cell should be focused on shift+tab reverse navigation', async ({ page }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const customButtonsCell = treeList.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_2');
    const cellToStartNavigation = treeList.getDataCell(0, 1);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Shift+Tab');

    await expect(expectedFocusedButton).toBeFocused();
  });

  test('Custom button inside custom buttons cell should be clickable by pressing enter key', async ({ page }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const customButtonsCell = treeList.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_1');
    const cellToStartNavigation = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    await expect(expectedFocusedButton).toHaveAttribute('has-been-clicked');
  });
});
