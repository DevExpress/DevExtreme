import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { ColumnsController } from '@ts/grids/grid_core/columns_controller/columns_controller';

describe('moveColumn', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  const getColumnsController = async (): Promise<ColumnsController> => {
    const { instance } = await createDataGrid({
      dataSource: [],
      width: 200,
      scrolling: { columnRenderingMode: 'virtual' },
      columns: [...'abcdefghij'].map((dataField) => ({ dataField, width: 100 })),
    });

    return instance.getController('columns');
  };

  const getVisibleDataFields = (
    columnsController: ColumnsController,
  ): (string | undefined)[] => columnsController.getVisibleColumns(null, true)
    .map(({ dataField }) => dataField);

  describe('when columns are rendered virtually', () => {
    it('should move a column that is replaced by the virtual column', async () => {
      const columnsController = await getColumnsController();

      columnsController.moveColumn(5, 0, 'headers', 'headers');

      expect(getVisibleDataFields(columnsController)).toEqual([...'fabcdeghij']);
    });
  });
});
