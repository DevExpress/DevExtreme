import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import TreeList from '../../../../models/treeList';

test.describe('Ai Column.Visual', () => {
  test('Default render', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: [
        {
          id: 1, parentId: 0, name: 'Name 1', value: 10,
        },
        {
          id: 2, parentId: 1, name: 'Name 2', value: 20,
        },
        {
          id: 3, parentId: 0, name: 'Name 3', value: 30,
        },
        {
          id: 4, parentId: 3, name: 'Name 4', value: 40,
        },
      ],
      keyExpr: 'id',
      parentIdExpr: 'parentId',
      expandedRowKeys: [3],
      columns: [
        { dataField: 'id', caption: 'ID' },
        { dataField: 'name', caption: 'Name' },
        { dataField: 'value', caption: 'Value' },
        {
          type: 'ai',
          caption: 'AI Column',
        },
      ],
    });

    // arrange, act
    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await testScreenshot(page, 'treelist__ai-column__default.png', { element: treeList.element });
  });

  test('AI Column when multiple selection is enabled', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: [
        {
          id: 1, parentId: 0, name: 'Name 1', value: 10,
        },
        {
          id: 2, parentId: 1, name: 'Name 2', value: 20,
        },
        {
          id: 3, parentId: 0, name: 'Name 3', value: 30,
        },
        {
          id: 4, parentId: 3, name: 'Name 4', value: 40,
        },
      ],
      keyExpr: 'id',
      parentIdExpr: 'parentId',
      expandedRowKeys: [3],
      selection: {
        mode: 'multiple',
      },
      columns: [
        {
          type: 'ai',
          caption: 'AI Column',
        },
        { dataField: 'id', caption: 'ID' },
        { dataField: 'name', caption: 'Name' },
        { dataField: 'value', caption: 'Value' },
      ],
    });

    // arrange, act
    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await testScreenshot(page, 'treelist__ai-column__multiple-selection.png', { element: treeList.element });
  });
});
