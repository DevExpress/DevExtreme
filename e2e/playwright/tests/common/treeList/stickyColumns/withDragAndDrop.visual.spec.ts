/* eslint-disable no-param-reassign -- customizeColumns changes the columns it gets */
import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import TreeList from '../../../../models/treeList';
import { getData } from '../../../dataGrid/helpers/generateDataSourceData';

test.describe('Sticky columns - Drag and Drop', () => {
  test('Fixed columns should work when drag and drop rows are enabled', async ({ page }) => {
    await createWidget(page, 'dxTreeList', (data) => ({
      dataSource: data,
      keyExpr: 'field_0',
      width: 500,
      columnFixing: {
        enabled: true,
      },
      showColumnHeaders: true,
      columnAutoWidth: true,
      rowDragging: {
        allowReordering: true,
        dropFeedbackMode: 'push',
      },
      customizeColumns(columns) {
        columns[5].fixed = true;
        columns[6].fixed = true;

        columns[8].fixed = true;
        columns[8].fixedPosition = 'right';
        columns[9].fixed = true;
        columns[9].fixedPosition = 'right';
      },
    }), DEFAULT_SELECTOR, { arg: getData(10, 10) });

    // arrange, act
    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'treelist_sticky_columns_with_drag_and_drop_before_interaction.png', { element: treeList.element });
  });
});
