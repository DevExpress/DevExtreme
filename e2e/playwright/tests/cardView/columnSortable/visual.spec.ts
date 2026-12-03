import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';
import { getColumnItem, triggerDragEnd, triggerDragStart } from './utils';

test.describe('CardView - ColumnSortable.Visual', () => {
  test('headerPanel dragging column when it has sorting and headerFilter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columnChooser: {
        enabled: true,
      },
      headerFilter: {
        visible: true,
      },
      columns: [{
        dataField: 'test',
        allowReordering: true,
        sortOrder: 'asc',
      }],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = cardView.getHeaderPanel().getHeaderItem(0).element;

    await triggerDragStart(columnElement);

    await testScreenshot(page, 'card-view_column-sortable_header-panel_dragging-column.png', { element: cardView.element });
  });

  test('dropzone appear in headerPanel when drag from columnChooser a column', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columnChooser: {
        enabled: true,
      },
      height: 600,
      columns: [
        { dataField: 'Column 1', visible: false },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0, 'columnChooser');

    await cardView.apiShowColumnChooser();

    await triggerDragStart(columnElement);
    await testScreenshot(page, 'card-view_column-sortable_empty-header-panel_dropzone_1.png', { element: cardView.element });

    await triggerDragEnd(columnElement);
    await testScreenshot(page, 'card-view_column-sortable_empty-header-panel_dropzone_2.png', { element: cardView.element });
  });

  test('dropzone appears in headerPanel when drag from columnChooser a column with allowReordering: false', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columnChooser: {
        enabled: true,
      },
      height: 600,
      columns: [
        { dataField: 'Column 1' },
        { dataField: 'Column 2', visible: false, allowReordering: false },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0, 'columnChooser');

    await cardView.apiShowColumnChooser();

    await triggerDragStart(columnElement);
    await testScreenshot(page, 'card-view_column-sortable_header-panel_dropzone_1.png', { element: cardView.element });

    await triggerDragEnd(columnElement);
    await testScreenshot(page, 'card-view_column-sortable_header-panel_dropzone_2.png', { element: cardView.element });
  });
});
