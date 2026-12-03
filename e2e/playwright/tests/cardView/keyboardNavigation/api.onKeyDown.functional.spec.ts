import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

const createCardView = async (page: Page, selectionMode?: 'multiple'): Promise<void> => {
  await page.evaluate(() => { (window as any).onKeyDownArgs = []; });
  await createWidget(page, 'dxCardView', (mode) => ({
    dataSource: new Array(6).fill(undefined).map((_, idx) => ({ id: idx })),
    columns: ['id'],
    keyExpr: 'id',
    onKeyDown: ({ handled, event: { key } }: { handled: boolean; event: KeyboardEvent }) => {
      (window as any).onKeyDownArgs.push({ handled, key });
    },
    ...mode ? { selection: { mode } } : {},
    height: 700,
  }), DEFAULT_SELECTOR, { arg: selectionMode });
};

const getKeyDownArgs = (page: Page): Promise<{ handled: boolean; key: string }[]> => page.evaluate(
  () => (window as any).onKeyDownArgs,
);

test.describe('KeyboardNavigation.OnKeyDown', () => {
  test('Should be called on header item unhandled event', async ({ page }) => {
    await createCardView(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerItem = cardView.getHeaderPanel().getHeaderItem(0);

    await headerItem.element.dispatchEvent('keydown', { key: 'a' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: false, key: 'a' }]);
  });

  test('Should be called on header item handled event', async ({ page }) => {
    await createCardView(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerItem = cardView.getHeaderPanel().getHeaderItem(0);

    await headerItem.element.dispatchEvent('keydown', { key: 'ArrowRight' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: true, key: 'ArrowRight' }]);
  });

  test('Should be called on card unhandled event', async ({ page }) => {
    await createCardView(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const card = cardView.getCard(0);

    await card.element.dispatchEvent('keydown', { key: 'b' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: false, key: 'b' }]);
  });

  test('Should be called on card handled event', async ({ page }) => {
    await createCardView(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const card = cardView.getCard(0);

    await card.element.dispatchEvent('keydown', { key: 'ArrowRight' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: true, key: 'ArrowRight' }]);
  });

  test('Should be called on card unhandled event inside focus trap', async ({ page }) => {
    await createCardView(page, 'multiple');

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const checkbox = cardView.getCard(0).getSelectCheckbox();

    await checkbox.dispatchEvent('keydown', { key: 'c' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: false, key: 'c' }]);
  });

  test('Should be called on card handled event inside focus trap', async ({ page }) => {
    await createCardView(page, 'multiple');

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const checkbox = cardView.getCard(0).getSelectCheckbox();

    await checkbox.dispatchEvent('keydown', { key: 'Escape' });

    await expect.poll(() => getKeyDownArgs(page)).toEqual([{ handled: true, key: 'Escape' }]);
  });
});
