import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';

test.describe('CardView - ColumnChooser.Visual', () => {
  test('column chooser in \'select\' mode', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columnChooser: {
        enabled: true,
        mode: 'select',
        height: 400,
        width: 400,
        search: {
          enabled: true,
        },
        selection: {
          allowSelectAll: true,
        },
      },
      columns: [
        { dataField: 'Column 1', visible: false },
        { dataField: 'Column 2', allowHiding: false },
        { dataField: 'Column 3', showInColumnChooser: false },
        { dataField: 'Column 4' },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnChooser = cardView.getColumnChooser();

    await cardView.apiShowColumnChooser();

    await testScreenshot(page, 'card-view_column-chooser_select_mode.png', { element: columnChooser.content });
  });

  test('column chooser in \'dragAndDrop\' mode', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
        height: 400,
        width: 400,
        search: {
          enabled: true,
        },
      },
      columns: [
        { dataField: 'Column 1', visible: false },
        { dataField: 'Column 2', visible: false, allowHiding: false },
        { dataField: 'Column 3', visible: false, showInColumnChooser: false },
        { dataField: 'Column 4', visible: false },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnChooser = cardView.getColumnChooser();

    await cardView.apiShowColumnChooser();

    await testScreenshot(page, 'card-view_column-chooser_drag_mode.png', { element: columnChooser.content });
  });

  test('cardView with opened columnChooser', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: Array.from({ length: 50 }, (_, i) => ({ value: `value_${i}` })),
      columnChooser: {
        enabled: true,
      },
      columns: [
        { dataField: 'value' },
      ],
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.apiShowColumnChooser();

    await testScreenshot(page, 'card-view_with_opened_column-chooser.png', { element: cardView.element });
  });
});
