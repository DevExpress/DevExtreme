import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

test.describe('KeyboardNavigation.Selection', () => {
  test('Should focus search text box after ctrl+f if card is focused', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(6).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      searchPanel: {
        visible: true,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    await firstCard.element.click();
    await firstCard.element.dispatchEvent('keydown', { key: 'f', ctrlKey: true });

    const toolbar = cardView.getToolbar();

    await toolbar.getSearchTextBox().expectFocused();
  });

  test('Should do nothing after ctrl+f if card is not focused', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(6).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      searchPanel: {
        visible: true,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();

    await toolbar.element.click();
    await toolbar.element.dispatchEvent('keydown', { key: 'f', ctrlKey: true });

    await toolbar.getSearchTextBox().expectFocused(false);
  });
});
