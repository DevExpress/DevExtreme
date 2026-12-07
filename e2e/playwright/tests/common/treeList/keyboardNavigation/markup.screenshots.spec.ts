import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import TreeList from '../../../../models/treeList';

test.describe('Keyboard Navigation - screenshots', () => {
  test('Focused cells should look correctly', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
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
      columns: ['id', 'columnA', 'columnB'],
      sorting: {
        mode: 'none',
      },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const headerRow = treeList.getHeaders().getHeaderRow(0);
    const headerCellToFocus = headerRow.getHeaderCell(0);
    const dataCellToFocus = treeList.getDataCell(0, 0);

    await headerCellToFocus.element.click();
    await page.keyboard.press('Tab');

    await headerRow.getHeaderCell(1).expectFocused();
    await testScreenshot(page, 'tree-list_keyboard-navigation-header-cell-focused.png', { element: treeList.element });

    await dataCellToFocus.element.click();
    await page.keyboard.press('Tab');

    await treeList.getDataCell(0, 1).expectFocusVisible();
    await testScreenshot(page, 'tree_list_keyboard-navigation-data-cell-focused.png', { element: treeList.element });
  });

  test('Focused custom buttons should look correctly', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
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
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const headerCellToFocus = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);
    const customButtonsCell = treeList.getDataCell(0, 0);

    await headerCellToFocus.element.click();
    await page.keyboard.press('Tab');

    await customButtonsCell.expectFocusVisible();
    await testScreenshot(page, 'tree-list_keyboard-navigation-custom-buttons-header-cell-focused.png', { element: treeList.element });

    await page.keyboard.press('Tab');

    await expect(customButtonsCell.getIconByTitle('button_1')).toBeFocused();
    await testScreenshot(page, 'tree-list_keyboard-navigation-custom-button-focused.png', { element: treeList.element });
  });
});
