import type { ColumnCellTemplateData } from 'devextreme/ui/tree_list';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import TreeList from '../../../models/treeList';
import type { ColumnViewTemplateOptions } from '../helpers/asyncTemplates';

type CellTemplateOptions = ColumnViewTemplateOptions<ColumnCellTemplateData>;

const getItems = (): Record<string, unknown>[] => {
  const items: Record<string, unknown>[] = [];

  for (let i = 0; i < 100; i += 1) {
    items.push({ key: `item_${i}`, parentKey: null });

    for (let j = 0; j < 100; j += 1) {
      items.push({ key: `item_${i}_${j}`, parentKey: `item_${i}` });
    }
  }

  return items;
};

test.describe('Public methods', () => {
  test('The navigateToRow method should work correctly when there are asynchronous cell templates and virtual scrolling is enabled (T1275775)', async ({ page }) => {
    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    for (const renderAsync of [true, false]) {
      for (const useNativeScrolling of [true, false]) {
        await test.step(`renderAsync = ${renderAsync}, scrolling.useNative = ${useNativeScrolling}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxTreeList', ({ items, isRenderAsync, useNative }) => ({
            dataSource: items,
            height: 500,
            width: 500,
            dataStructure: 'plain',
            parentIdExpr: 'parentKey',
            keyExpr: 'key',
            renderAsync: isRenderAsync,
            scrolling: {
              mode: 'virtual',
              useNative,
            },
            templatesRenderAsynchronously: true,
            columns: [{
              dataField: 'key',
              cellTemplate: 'testCellTemplate',
            }],
            integrationOptions: {
              templates: {
                testCellTemplate: {
                  render({ model, container, onRendered }: CellTemplateOptions) {
                    // The template renders after the grid, like a framework's async template.
                    // eslint-disable-next-line no-restricted-syntax
                    setTimeout(() => {
                      container.append($('<span/>').text(model.value));
                      onRendered();
                    }, 100);
                  },
                },
              },
            },
          }), DEFAULT_SELECTOR, {
            arg: { items: getItems(), isRenderAsync: renderAsync, useNative: useNativeScrolling },
          });

          await expect(treeList.getDataCell(0, 0).element).toContainText('item_');

          await treeList.apiNavigateToRow('item_80_50');

          await expect(treeList.getDataCell(131, 0).element).toContainText('item_');

          await testScreenshot(page, `T1275775-navigateToRow-with-async-cell-templates_(renderAsync=${renderAsync}_useNativeScrolling=${useNativeScrolling}).png`, { element: treeList.element });
        });
      }
    }
  });
});
