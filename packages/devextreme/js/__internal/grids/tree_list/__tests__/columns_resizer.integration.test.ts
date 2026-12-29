import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import type { Column } from '../../grid_core/columns_controller/types';
import type { TreeListInstance } from './__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createTreeList,
} from './__mock__/helpers/utils';

const createResizableTreeList = async (): Promise<TreeListInstance> => {
  const { instance } = await createTreeList({
    dataSource: [{ id: 1, parentId: 0, a: 'a' }, { id: 2, parentId: 1, a: 'b' }],
    columns: [{ dataField: 'a', minWidth: 50 }, 'id'],
    allowColumnResizing: true,
    columnResizingMode: 'nextColumn',
  });

  return instance;
};

const getColumn = (instance: TreeListInstance, name: string): Column => {
  const column = instance.getController('columns').columnOption(name);

  if (!column) {
    throw new Error(`Column "${name}" not found`);
  }

  return column;
};

describe('TreeList ColumnsResizer', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('should allow resizing the column with the expand button', async () => {
    const instance = await createResizableTreeList();

    const result = instance.getController('columnsResizer').canResizeColumn(getColumn(instance, 'a'));

    expect(result).toBe(true);
  });

  it('should not allow resizing the last visible column in nextColumn mode', async () => {
    const instance = await createResizableTreeList();

    const result = instance.getController('columnsResizer').canResizeColumn(getColumn(instance, 'id'));

    expect(result).toBe(false);
  });

  it('should return the column minWidth as the minimum', async () => {
    const instance = await createResizableTreeList();

    const range = instance.getController('columnsResizer').getColumnWidthRange(getColumn(instance, 'a'));

    expect(range.min).toBe(50);
  });
});
