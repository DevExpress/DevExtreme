import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { Column, Properties as DataGridProperties } from '@js/ui/data_grid';

import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '../../__tests__/__mock__/helpers/utils';

const STICKY_COLUMN_LEFT_CLASS = 'dx-datagrid-sticky-column-left';
const TRANSPARENT_GROUP_CELL_CLASS = 'dx-datagrid-transparent-group-cell';

const dataSource = [
  {
    id: 1, group: 'Group 1', company: 'Company 1', phone: 'Phone 1', fax: 'Fax 1', city: 'City 1', amount: 1, count: 2,
  },
  {
    id: 2, group: 'Group 1', company: 'Company 2', phone: 'Phone 2', fax: 'Fax 2', city: 'City 2', amount: 1, count: 2,
  },
];

const getColumns = (patches: Record<string, Partial<Column>> = {}): Column[] => [
  { dataField: 'group', groupIndex: 0 },
  { dataField: 'company', width: 250 },
  { dataField: 'phone', width: 250 },
  { dataField: 'fax', width: 250 },
  { dataField: 'city', width: 250 },
  { dataField: 'amount', width: 250 },
  { dataField: 'count', width: 250 },
].map((column) => ({ ...column, ...patches[column.dataField] }));

const alignedGroupItems = [
  { column: 'amount', summaryType: 'sum' as const, alignByColumn: true },
  { column: 'count', summaryType: 'sum' as const, alignByColumn: true },
];

const createGrid = async (
  options: DataGridProperties = {},
): ReturnType<typeof createDataGrid> => {
  const result = await createDataGrid({
    dataSource,
    width: 1000,
    columnFixing: { enabled: true },
    columns: getColumns(),
    summary: { groupItems: alignedGroupItems },
    ...options,
  });

  await flushAsync();

  return result;
};

describe('Sticky columns: group row with aligned group summaries', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('when no data column is fixed', () => {
    it('should keep the group cell pinned and make its background transparent (T1338898)', async () => {
      const { component } = await createGrid();

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(STICKY_COLUMN_LEFT_CLASS)).toBe(true);
      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(true);
    });

    it('should make the outer group cell transparent when data is grouped by two columns (T1338898)', async () => {
      const { component } = await createGrid({
        dataSource: dataSource.map((item) => ({ ...item, subGroup: 'A' })),
        columns: [...getColumns(), { dataField: 'subGroup', groupIndex: 1 }],
      });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(true);
    });
  });

  describe('when columns are rendered virtually and a sticky column is inside the group cell', () => {
    it('should make the group cell transparent because the sticky column is not fixed (T1338898)', async () => {
      const { component } = await createGrid({
        width: 2000,
        columns: getColumns({ phone: { fixed: true, fixedPosition: 'sticky' } }),
        scrolling: { columnRenderingMode: 'virtual' },
      });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(true);
    });
  });

  describe('when a data column is fixed at the start of the group cell', () => {
    it('should make the group cell transparent (T1338898)', async () => {
      const { component } = await createGrid({
        columns: getColumns({ company: { fixed: true, fixedPosition: 'left' } }),
      });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(true);
    });
  });

  describe('when a sticky column is inside the group cell', () => {
    it('should keep the group cell background (T1338898)', async () => {
      const { component } = await createGrid({
        columns: getColumns({ phone: { fixed: true, fixedPosition: 'sticky' } }),
      });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(false);
    });
  });

  describe('when the group row has no aligned summaries', () => {
    it('should keep the group cell background (T1338898)', async () => {
      const { component } = await createGrid({
        summary: {
          groupItems: alignedGroupItems.map((item) => ({ ...item, alignByColumn: false })),
        },
      });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(false);
    });
  });

  describe('when column fixing is disabled', () => {
    it('should not change the group cell (T1338898)', async () => {
      const { component } = await createGrid({ columnFixing: { enabled: false } });

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(false);
    });
  });

  describe('when columns are rendered virtually and the group row has no aligned summaries', () => {
    it('should keep the group cell background after horizontal scroll (T1338898)', async () => {
      const virtualColumns = Array.from({ length: 100 }, (_, index) => ({
        dataField: `field${index}`,
        width: 100,
      }));
      const { component } = await createGrid({
        dataSource: [{
          id: 1,
          group: 'Group 1',
          ...Object.fromEntries(virtualColumns.map(({ dataField }, index) => [dataField, index])),
        }],
        width: 500,
        columns: [{ dataField: 'group', groupIndex: 0 }, ...virtualColumns],
        summary: { groupItems: [{ column: 'field0', summaryType: 'count' }] },
        scrolling: { columnRenderingMode: 'virtual' },
      });

      const scrollContainer = component.getScrollableContainer();
      scrollContainer.scrollLeft = 5000;
      scrollContainer.dispatchEvent(new Event('scroll'));
      await flushAsync();

      const groupCell = component.getGroupRow(0).getGroupCell();

      expect(scrollContainer.scrollLeft).toBe(5000);
      expect(groupCell.classList.contains(TRANSPARENT_GROUP_CELL_CLASS)).toBe(false);
    });
  });
});
