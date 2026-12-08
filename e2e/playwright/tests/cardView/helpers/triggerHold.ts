import type Card from '../../../models/cardView/card';

// A long tap: the card view selects on the "dxhold" event.
export const triggerHold = (card: Card): Promise<void> => card.element.evaluate((element) => {
  $(element).trigger('dxhold');
});
