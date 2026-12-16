import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { setAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import TreeView from '../../../models/treeView';
import { employees } from './data';

test.describe('TreeView', () => {
  test('TreeView: height should be calculated correctly when searchEnabled is true (T1138605)', async ({ page }) => {
    await createWidget(page, 'dxTreeView', (items) => ({
      width: 300,
      height: 350,
      searchEnabled: true,
      items,
      itemTemplate(item: { fullName: string; position: string }) {
        return `<div>${item.fullName} (${item.position})</div>`;
      },
    }), undefined, { arg: employees });

    const treeView = new TreeView(page, DEFAULT_SELECTOR);

    await treeView.getScrollable().evaluate((element) => {
      ($(element) as any).dxScrollable('instance').scrollTo({ top: 1000 });
    });

    await testScreenshot(page, 'TreeView scrollable has correct height.png', { element: DEFAULT_SELECTOR });
  });

  [true, false].forEach((rtlEnabled) => {
    (['selectAll', 'normal', 'none'] as const).forEach((showCheckBoxesMode) => {
      const testName = `TreeView selection showCheckBoxesMode=${showCheckBoxesMode},rtl=${rtlEnabled}`;

      test(testName, async ({ page }) => {
        await setAttribute(page, DEFAULT_SELECTOR, 'class', 'dx-theme-generic-typography');

        await createWidget(page, 'dxTreeView', ({ items, mode, rtl }) => ({
          items,
          width: 300,
          selectionMode: 'multiple',
          showCheckBoxesMode: mode,
          rtlEnabled: rtl,
          itemTemplate(item: { fullName: string; position: string }) {
            return `<div>${item.fullName} (${item.position})</div>`;
          },
        }), undefined, { arg: { items: employees, mode: showCheckBoxesMode, rtl: rtlEnabled } });

        await testScreenshot(page, `${testName}.png`, { element: DEFAULT_SELECTOR });
      });
    });
  });

  (['normal', 'none'] as const).forEach((showCheckBoxesMode) => {
    const testName = `Treeview with custom icons showCheckBoxesMode=${showCheckBoxesMode}`;

    test(testName, async ({ page }) => {
      await createWidget(page, 'dxTreeView', ({ items, mode }) => ({
        items,
        width: 300,
        showCheckBoxesMode: mode,
        expandIcon: 'add',
        collapseIcon: 'minus',
        itemTemplate(item: { fullName: string; position: string }) {
          return `<div>${item.fullName} (${item.position})</div>`;
        },
      }), undefined, { arg: { items: employees, mode: showCheckBoxesMode } });

      await page.locator('.dx-treeview-item').nth(1).click();

      await testScreenshot(page, `${testName}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  test('TreeView checkBox focus styles', async ({ page }) => {
    await createWidget(page, 'dxTreeView', {
      items: [{
        ID: '1',
        text: 'Item 1',
        expanded: true,
        items: [
          {
            ID: '1_1',
            text: 'Item 1_1',
            selected: true,
          }, {
            ID: '1_2',
            text: 'Item 1_2',
          },
        ],
      }],
      width: 300,
      showCheckBoxesMode: 'normal',
    });

    await page.keyboard.press('Tab');

    await testScreenshot(page, 'Treeview indeterminate CheckBox focus.png', { element: DEFAULT_SELECTOR });

    await page.keyboard.press('ArrowDown');

    await testScreenshot(page, 'Treeview checked CheckBox focus.png', { element: DEFAULT_SELECTOR });

    await page.keyboard.press('ArrowDown');

    await testScreenshot(page, 'Treeview unchecked CheckBox focus.png', { element: DEFAULT_SELECTOR });
  });
});
