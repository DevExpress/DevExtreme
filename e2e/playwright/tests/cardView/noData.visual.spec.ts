import { test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import { testScreenshot } from '../../helpers/screenshots';
import CardView from '../../models/cardView';

test.describe('CardView - HeaderPanel', () => {
  test('default render', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      width: 1000,
      height: 600,
      columns: ['Customer', 'Order Date'],
      dataSource: [],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'content-no-data.png', { element: cardView.element });
  });
});
