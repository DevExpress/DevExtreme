import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

const expectSelectionState = async (cardView: CardView, state: boolean[]): Promise<void> => {
  for (let idx = 0; idx < state.length; idx += 1) {
    await cardView.getCard(idx).expectSelected(state[idx]);
  }
};

test.describe('KeyboardNavigation.Selection', () => {
  test('Should handle selection in single mode', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    for (const { caseName, keys, result } of [
      { caseName: 'card selection', keys: ['Space'], result: [false, true, false] },
      { caseName: 'card cannot be deselected', keys: ['Space', 'Space'], result: [false, true, false] },
      { caseName: 'the next card selection', keys: ['Space', 'ArrowRight', 'Space'], result: [false, false, true] },
    ]) {
      await test.step(caseName, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          dataSource: new Array(3).fill(undefined).map((_, idx) => ({ id: idx })),
          columns: ['id'],
          keyExpr: 'id',
          selection: {
            mode: 'single',
          },
          height: 700,
        });

        await firstCard.element.click();
        for (const key of keys) {
          await page.keyboard.press(key);
        }

        await expectSelectionState(cardView, result);
      });
    }
  });

  test('Should handle selection in multiple mode', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    for (const { caseName, keys, result } of [
      { caseName: 'card selection', keys: ['Space'], result: [false, true, false] },
      { caseName: 'card deselection', keys: ['Space', 'Space'], result: [false, false, false] },
      { caseName: 'the next card selection', keys: ['Space', 'ArrowRight', 'Space'], result: [false, true, true] },
      { caseName: 'range selection', keys: ['ArrowLeft', 'Space', 'ArrowRight', 'ArrowRight', 'Shift+Space'], result: [true, true, true] },
    ]) {
      await test.step(caseName, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          dataSource: new Array(3).fill(undefined).map((_, idx) => ({ id: idx })),
          columns: ['id'],
          keyExpr: 'id',
          selection: {
            mode: 'multiple',
          },
          height: 700,
        });

        await firstCard.element.click();
        for (const key of keys) {
          await page.keyboard.press(key);
        }

        await expectSelectionState(cardView, result);
      });
    }
  });

  test('Should do nothing after ctrl+a with selection single mode', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(3).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      selection: {
        mode: 'single',
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    await firstCard.element.dispatchEvent('keydown', { key: 'a', ctrlKey: true });

    await expectSelectionState(cardView, [false, false, false]);
  });

  test('Should select all cards after ctrl+a with selection multiple mode', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(3).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      selection: {
        mode: 'multiple',
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    await firstCard.element.dispatchEvent('keydown', { key: 'a', ctrlKey: true });

    await expectSelectionState(cardView, [true, true, true]);
  });
});
