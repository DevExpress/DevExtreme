import type { Page } from '@playwright/test';
import type { Properties } from 'devextreme/ui/tree_list';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { changeTheme } from '../../../helpers/testPageUtils';
import TreeList from '../../../models/treeList';

const getItems = (): Record<string, unknown>[] => {
  const items: Record<string, unknown>[] = [];
  for (let i = 0; i < 100; i += 1) {
    items.push({
      ID: i + 1,
      Name: `Name ${i + 1}`,
    });
  }
  return items;
};

// Every test has its own browser context, so the state saved in the local storage of the previous
// test is gone.
const createTreeList = (page: Page, config: Properties = {}): Promise<void> => createWidget(
  page,
  'dxTreeList',
  ({ items, extraConfig }) => ({
    dataSource: items,
    keyExpr: 'ID',
    height: 500,
    stateStoring: {
      enabled: true,
      type: 'custom',
      customSave: (state) => {
        localStorage.setItem('mystate', JSON.stringify(state));
      },
      customLoad: () => {
        let state = localStorage.getItem('mystate');
        if (state) {
          state = JSON.parse(state);
        }
        return state;
      },
    },
    focusedRowEnabled: true,
    focusedRowKey: 90,
    ...extraConfig,
  }),
  DEFAULT_SELECTOR,
  { arg: { items: getItems(), extraConfig: config } },
);

test.describe('Focused row', () => {
  test('Focused row should be shown after reloading the page (T1058983)', async ({ page, theme }) => {
    await createTreeList(page);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    // assert
    await expect.poll(() => treeList.isFocusedRowInViewport()).toBe(true);

    // act
    await treeList.scrollTo({ top: 0 });

    // assert
    // The simulated scrollable (Linux) reports -0 at the top, which toBe(0) rejects.
    await expect.poll(() => treeList.getScrollTop()).toBeCloseTo(0);

    await page.reload();
    await page.waitForFunction(() => !!(window as any).DevExpress);
    // A reload drops the theme the fixture applied.
    await changeTheme(page, theme);
    await createTreeList(page);

    // assert
    await expect.poll(() => treeList.isFocusedRowInViewport()).toBe(true);
  });

  test('TreeList - Unable to focus a node when deleting the previous node in certain scenarios (T1178893)', async ({ page }) => {
    await createTreeList(page, {
      editing: {
        mode: 'row',
        allowUpdating: true,
        allowAdding: true,
        allowDeleting: true,
      },
      focusedRowKey: 3,
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect(treeList.getFocusedRow().element).toHaveAttribute('aria-rowindex', '3');

    await treeList.getDataRow(2).getCommandCell(2).getButton(2).click();
    await treeList.getConfirmDeletionButton().click();
    await expect(treeList.getFocusedRow().element).toHaveAttribute('aria-rowindex', '3');

    await treeList.getDataRow(2).getCommandCell(2).getButton(2).click();
    await treeList.getConfirmDeletionButton().click();
    await expect(treeList.getFocusedRow().element).toHaveAttribute('aria-rowindex', '3');
    await expect(treeList.getDataRow(2).getDataCell(0).element).toHaveText('5');
  });
});
