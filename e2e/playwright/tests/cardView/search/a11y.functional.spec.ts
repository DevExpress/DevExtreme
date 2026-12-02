import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

test.describe('CardView - Search.A11y.Functional', () => {
  test('Search field should have aria-label attribute', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox();

    await expect(searchBox.input).toHaveAttribute('aria-label', 'Search in the card view');
  });
});
