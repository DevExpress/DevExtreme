import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

test.describe('CardView - Common Behavior', () => {
  test('cardHeader.visibility property should change on contentReady', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [{ ID: 1 }],
      onContentReady(e) {
        e.component.option('cardHeader.visible', true);
      },
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect.poll(() => cardView.apiOption('cardHeader.visible')).toBe(true);
    await expect(cardView.getCard(0).getHeader()).toBeAttached();
  });
});
