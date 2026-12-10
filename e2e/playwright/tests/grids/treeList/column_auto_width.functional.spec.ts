import type { Properties } from 'devextreme/ui/tree_list';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TreeList from '../../../models/treeList';
import ExpandableCell from '../../../models/treeList/expandableCell';

interface TreeListItem {
  id: number;
  parentId: number;
  name: string;
  size: number;
  date: string;
}

const treeListData: TreeListItem[] = [
  {
    id: 1, parentId: 0, name: 'Root item with a long name', size: 1024, date: '2024-01-01',
  },
  {
    id: 2, parentId: 1, name: 'Child 1', size: 512, date: '2024-02-01',
  },
  {
    id: 3, parentId: 1, name: 'Child 2 with a longer name value', size: 256, date: '2024-03-01',
  },
  {
    id: 4, parentId: 0, name: 'Second root', size: 2048, date: '2024-04-01',
  },
];

const treeListConfig: Properties = {
  dataSource: treeListData,
  keyExpr: 'id',
  parentIdExpr: 'parentId',
  columnAutoWidth: true,
  width: 500,
  repaintChangesOnly: true,
  columns: [
    { dataField: 'name' },
    { dataField: 'size', width: 100 },
    { dataField: 'date', width: 150 },
  ],
  scrolling: {
    mode: 'standard',
    useNative: false,
  },
};

const getNameWidth = async (treeList: TreeList): Promise<number> => {
  const [nameWidth] = await treeList.getHeaderCellWidths();

  return nameWidth;
};

const expectFixedWidths = async (treeList: TreeList): Promise<void> => {
  const [, sizeWidth, dateWidth] = await treeList.getHeaderCellWidths();

  expect(sizeWidth).toBe(100);
  expect(dateWidth).toBe(150);
};

test.describe('Columns Auto Width', () => {
  // T1328904
  test('columns should update auto width when expanding row', async ({ page }) => {
    await createWidget(page, 'dxTreeList', treeListConfig);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect.poll(() => treeList.getHeaderCellWidths()).toEqual([250, 100, 150]);
    const nameWidthBefore = await getNameWidth(treeList);

    const expandableCell = new ExpandableCell(treeList.getDataRow(0).getDataCell(0));
    await expandableCell.getExpandButton().click();

    await expect.poll(() => getNameWidth(treeList)).toBeGreaterThan(nameWidthBefore);
    await expectFixedWidths(treeList);
  });

  // T1328904
  test('columns should update auto width when collapsing row', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      ...treeListConfig,
      expandedRowKeys: [1],
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await expect.poll(() => treeList.isReady()).toBe(true);

    const nameWidthBefore = await getNameWidth(treeList);

    const expandableCell = new ExpandableCell(treeList.getDataRow(0).getDataCell(0));
    await expandableCell.getCollapseButton().click();

    await expect.poll(() => getNameWidth(treeList)).toBeLessThan(nameWidthBefore);
    await expectFixedWidths(treeList);
  });

  // T1328904
  test('columns should update auto width when expanded row keys are updated using API', async ({ page }) => {
    await createWidget(page, 'dxTreeList', treeListConfig);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect.poll(() => treeList.getHeaderCellWidths()).toEqual([250, 100, 150]);
    const nameWidthBefore = await getNameWidth(treeList);

    await treeList.apiOption('expandedRowKeys', [1]);

    await expect.poll(() => getNameWidth(treeList)).toBeGreaterThan(nameWidthBefore);
    await expectFixedWidths(treeList);
  });

  test('columns should update auto width after loadDescendants call', async ({ page }) => {
    await createWidget(page, 'dxTreeList', ({ config, data }): Properties => ({
      ...config,
      // @ts-expect-error load-only data source
      dataSource: {
        key: 'id',
        load: (loadOptions: any) => {
          let result = data;

          if (loadOptions.filter) {
            const parentIds = loadOptions.filter[0] === 'parentId'
              ? [loadOptions.filter[2]]
              : loadOptions.filter
                .filter((f: any) => Array.isArray(f) && f[0] === 'parentId')
                .map((f: any) => f[2]);

            if (parentIds.length) {
              result = data.filter((item) => parentIds.includes(item.parentId));
            }
          }
          return Promise.resolve(result);
        },
      },
      remoteOperations: {
        filtering: true,
      },
    }), DEFAULT_SELECTOR, { arg: { config: treeListConfig, data: treeListData } });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.apiLoadDescendants(1);

    await expect.poll(() => treeList.getHeaderCellWidths()).toEqual([250, 100, 150]);

    const expandableCell = new ExpandableCell(treeList.getDataRow(0).getDataCell(0));
    await expandableCell.getExpandButton().click();

    await expect.poll(() => getNameWidth(treeList)).toBeGreaterThan(250);
    await expectFixedWidths(treeList);
  });
});
