import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

test.describe('CardView - FilterPanel Appearance', () => {
  test('FilterPanel and FilterBuilderPopup screenshots', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      filterValue: ['title', '=', 'Mr.'],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const popup = cardView.getFilterPanel().getFilterBuilderPopup();

    await testScreenshot(page, 'cardView_FilterPanel.png', { element: cardView.getFilterPanel().element });

    await cardView.getFilterPanel().getIconFilter().element.click();

    await testScreenshot(page, 'cardView_FilterBuilderPopup.png', { element: popup.element });
  });
});
