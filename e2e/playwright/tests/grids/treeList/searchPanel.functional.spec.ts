import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TreeList from '../../../models/treeList';

test.describe('SearchPanel', () => {
  test('Items are shown in the original order after search is applied - T1274434 - 1', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      showBorders: true,
      showRowLines: true,
      expandedRowKeys: [1],
      searchPanel: {
        visible: true,
      },
      columns: ['text'],
      dataSource: [
        { id: 1, parentId: 0, text: 'parent1' },
        { id: 2, parentId: 0, text: 'test1' },
        { id: 3, parentId: 1, text: 'test2' },
      ],
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await treeList.apiSearchByText('test');

    await expect.poll(async () => (await treeList.apiGetVisibleRows()).length).toBe(3);

    await expect.poll(() => treeList.apiGetCellValue(0, 0)).toBe('parent1');

    await expect.poll(() => treeList.apiGetCellValue(1, 0)).toBe('test2');

    await expect.poll(() => treeList.apiGetCellValue(2, 0)).toBe('test1');
  });

  test('Items are shown in the original order after search is applied - T1274434 - 2', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      showBorders: true,
      showRowLines: true,
      expandedRowKeys: [1],
      searchPanel: {
        visible: true,
      },
      columns: ['text'],
      dataSource: [
        { id: 1, parentId: 0, text: 'parent1' },
        { id: 2, parentId: 0, text: 'test1' },
        { id: 3, parentId: 1, text: 'test2' },
        { id: 4, parentId: 0, text: 'parent2' },
      ],
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await treeList.apiSearchByText('test');

    await expect.poll(async () => (await treeList.apiGetVisibleRows()).length).toBe(3);

    await expect.poll(() => treeList.apiGetCellValue(0, 0)).toBe('parent1');

    await expect.poll(() => treeList.apiGetCellValue(1, 0)).toBe('test2');

    await expect.poll(() => treeList.apiGetCellValue(2, 0)).toBe('test1');
  });
});
