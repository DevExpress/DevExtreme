import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

const createCardView = async (page: Page): Promise<void> => {
  await page.evaluate(() => { (window as any).onFocusedCardChangedArgs = []; });
  await createWidget(page, 'dxCardView', () => ({
    dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
    columns: ['id'],
    keyExpr: 'id',
    paging: {
      pageSize: 9,
    },
    // @ts-expect-error cardIndex argument
    onFocusedCardChanged: ({ cardIndex }) => {
      (window as any).onFocusedCardChangedArgs.push(cardIndex);
    },
    height: 700,
  }));
};

const getFocusedCardChangedArgs = (page: Page): Promise<number[]> => page.evaluate(
  () => (window as any).onFocusedCardChangedArgs,
);

test.describe('KeyboardNavigation.onFocusedCardChanged', () => {
  test('Should be called on each card focus change', async ({ page }) => {
    await createCardView(page);

    const keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'];
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const card = cardView.getCard(4);

    await card.element.click();

    for (const key of keys) {
      await card.element.dispatchEvent('keydown', { key });
    }

    await expect.poll(() => getFocusedCardChangedArgs(page)).toEqual([4, 7, 8, 5, 4]);
  });

  test('Should be called on focus change by click', async ({ page }) => {
    await createCardView(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(5);
    const secondCard = cardView.getCard(8);
    const thirdCard = cardView.getCard(0);

    await firstCard.element.click();
    await secondCard.element.click();
    await thirdCard.element.click();

    await expect.poll(() => getFocusedCardChangedArgs(page)).toEqual([5, 8, 0]);
  });
});
