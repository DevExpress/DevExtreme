import type { Locator } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

const getOffsetHeight = (element: Locator): Promise<number> => element.evaluate(
  (node: HTMLElement) => node.offsetHeight,
);

test.describe('CardView - FilterBuilderPopup API', () => {
  test('filterBuilderPopup.height API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterBuilderPopup: {
          height: 500,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterBuilderPopup = await cardView.getFilterPanel().openFilterBuilderPopup();
    const popupContent = filterBuilderPopup.asPopup().content.first();

    await expect.poll(() => getOffsetHeight(popupContent)).toBe(500);

    await cardView.apiOption('filterBuilderPopup.height', 700);

    await expect.poll(() => getOffsetHeight(popupContent)).toBe(700);
  });

  test('filterBuilderPopup.title API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterBuilderPopup: {
          title: 'Test',
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterBuilderPopup = await cardView.getFilterPanel().openFilterBuilderPopup();

    await expect(filterBuilderPopup.asPopup().getToolbar()).toHaveText('Test');

    await cardView.apiOption('filterBuilderPopup.title', 'Test2');

    await expect(filterBuilderPopup.asPopup().getToolbar()).toHaveText('Test2');
  });
});
