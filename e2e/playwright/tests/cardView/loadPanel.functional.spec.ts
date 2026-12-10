import type { Properties } from 'devextreme/ui/card_view';
import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import CardView from '../../models/cardView';

test.describe('CardView - LoadPanel', () => {
  test.use({ browserSize: [800, 800] });

  test('The load panel should match the size of the component’s root container', async ({ page }) => {
    await createWidget(page, 'dxCardView', (): Properties => ({
      width: 500,
      height: 300,
      // @ts-expect-error load-only data source
      dataSource: {
        key: 'id',
        load: () => new Promise(() => {}),
      },
      columns: ['A', 'B', 'C', 'D'],
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const loadPanel = cardView.getLoadPanel();
    const cardViewOffset = await cardView.getElementOffset();

    await expect.poll(() => loadPanel.getShadowWidth()).toBe(500);
    await expect.poll(() => loadPanel.getShadowHeight()).toBe(300);
    await expect.poll(() => loadPanel.getShadowOffset()).toEqual(cardViewOffset);
  });
});
