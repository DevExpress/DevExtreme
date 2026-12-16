import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TextBox from '../../../models/textBox';
import TreeView from '../../../models/treeView';
import { employees } from './data';

test.describe('TreeView', () => {
  test('Treeview search, selectAll item and nodes should be focused in DOM elements order when navigating with tab and shift+tab', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      searchEnabled: true,
      showCheckBoxesMode: 'selectAll',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();
    const searchTextBox = new TextBox(page, treeView.getSearchTextBox());
    const node = treeView.getNode(0);

    await page.keyboard.press('Tab');
    await searchTextBox.expectFocused();
    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
    await page.keyboard.press('Shift+Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Shift+Tab');
    await searchTextBox.expectFocused();
  });

  test('Treeview items focus order should be correct when changing showCheckBoxesMode from normal to selectAll at runtime', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      showCheckBoxesMode: 'normal',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const node = treeView.getNode(0);

    await treeView.option('showCheckBoxesMode', 'selectAll');

    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();

    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
  });

  test('Treeview items focus order should be correct when changing showCheckBoxesMode from none to selectAll at runtime', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      showCheckBoxesMode: 'none',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const node = treeView.getNode(0);

    await treeView.option('showCheckBoxesMode', 'selectAll');

    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();

    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
  });

  test('Treeview items focus order should be correct when changing showCheckBoxesMode at runtime with search enabled', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      searchEnabled: true,
      showCheckBoxesMode: 'normal',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const searchBar = new TextBox(page, treeView.getSearchTextBox());
    const node = treeView.getNode(0);

    await treeView.option('showCheckBoxesMode', 'selectAll');

    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();

    await page.keyboard.press('Tab');
    await searchBar.expectFocused();
    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
  });

  test('Treeview items focus order should be correct when changing search panel mode at runtime', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      searchEnabled: false,
      showCheckBoxesMode: 'selectAll',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();
    const node = treeView.getNode(0);

    await treeView.option('searchEnabled', 'true');

    const searchBar = new TextBox(page, treeView.getSearchTextBox());

    await page.keyboard.press('Tab');
    await searchBar.expectFocused();
    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
  });

  test('Treeview node container should be focused after selectAll item when navigating with tab when no search bar is present', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      showCheckBoxesMode: 'selectAll',
      items: employees,
    });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);
    const selectAllItemCheckBox = treeView.getSelectAllCheckBox();
    const node = treeView.getNode(0);

    await page.keyboard.press('Tab');
    await selectAllItemCheckBox.expectFocused();
    await page.keyboard.press('Tab');
    await node.expectFocused();
  });
});
