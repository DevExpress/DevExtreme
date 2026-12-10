import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TreeList from '../../../models/treeList';

test.describe('Focus', () => {
  // T1294363
  test('Focus method should focus the first data cell', async ({ page }) => {
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: [
        { id: 1, parentId: 0, name: 'name 1' },
        { id: 2, parentId: 1, name: 'name 2' },
        { id: 3, parentId: 0, name: 'name 3' },
      ],
      keyExpr: 'id',
      parentId: 'parentId',
      columns: [
        'id',
        {
          dataField: 'name',
          cellTemplate: (_, options) => $('<div>').attr('tabindex', 0).text(options.text),
        },
      ],
    }));

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.apiFocus();

    await expect(treeList.getDataCell(0, 0).element).toBeFocused();
  });

  // T1294363
  test('Focus method should focus the first data row when focusedRowEnabled = true', async ({ page }) => {
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: [
        { id: 1, parentId: 0, name: 'name 1' },
        { id: 2, parentId: 1, name: 'name 2' },
        { id: 3, parentId: 0, name: 'name 3' },
      ],
      keyExpr: 'id',
      parentId: 'parentId',
      focusedRowEnabled: true,
      columns: [
        'id',
        {
          dataField: 'name',
          cellTemplate: (_, options) => $('<div>').attr('tabindex', 0).text(options.text),
        },
      ],
    }));

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.apiFocus();

    await expect(treeList.getDataRow(0).element).toBeFocused();
  });
});
