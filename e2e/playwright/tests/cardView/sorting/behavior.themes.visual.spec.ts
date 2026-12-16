import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';
import { data } from '../helpers/simpleArrayData';

const baseConfig = {
  dataSource: data,
  height: 500,
};

test.describe('CardView - Sorting Behavior - Themes', () => {
  test('Default render', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'desc',
        },
        {
          dataField: 'name',
        },
        {
          dataField: 'lastName',
        },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'cardview_headers_default_render.png', { element: cardView.element });
  });

  test('Default multiple sorting render', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'desc',
        },
        {
          dataField: 'name',
          sortOrder: 'asc',
        },
        {
          dataField: 'lastName',
        },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'cardview_headers_with_multiple_sorting_render.png', { element: cardView.element });
  });
});
