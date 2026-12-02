import type { Locator } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

const getClientHeight = (element: Locator): Promise<number> => element.evaluate(
  (node) => node.clientHeight,
);

test.describe('CardView - FilterBuilder API', () => {
  test('filterBuilder.height API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterBuilder: {
          height: 500,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterBuilderPopup = await cardView.getFilterPanel().openFilterBuilderPopup();

    await expect.poll(() => getClientHeight(filterBuilderPopup.getFilterBuilder().element))
      .toBe(500);

    await cardView.apiOption('filterBuilder.height', 700);

    await expect.poll(() => getClientHeight(filterBuilderPopup.getFilterBuilder().element))
      .toBe(700);
  });

  test('filterBuilder.hint API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterBuilder: {
          hint: 'Test',
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterBuilderPopup = await cardView.getFilterPanel().openFilterBuilderPopup();

    await expect(filterBuilderPopup.getFilterBuilder().element).toHaveAttribute('title', 'Test');

    await cardView.apiOption('filterBuilder.hint', 'Test2');

    await expect(filterBuilderPopup.getFilterBuilder().element).toHaveAttribute('title', 'Test2');
  });
});
