import { expect } from '@playwright/test';
import type CardView from '../../../models/cardView';

const FIELD_CAPTION_SELECTOR = '.dx-cardview-field-caption';

export const getCardFieldCaptions = async (
  cardView: CardView,
  expectedCount: number,
  cardIndex = 0,
): Promise<string[]> => {
  const card = cardView.getCard(cardIndex);

  await expect(card.element.locator(FIELD_CAPTION_SELECTOR)).toHaveCount(expectedCount);

  return card.getCaptions();
};
