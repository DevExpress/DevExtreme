import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { addFocusableElementAfter, FOCUSABLE_END_SELECTOR } from '../../../helpers/domUtils';
import CardView from '../../../models/cardView';

const getResultMatrix = (rowIdx: number, colIdx: number): boolean[] => new Array(9)
  .fill(false)
  .map((_, idx) => idx === (rowIdx * 3 + colIdx));

const expectFocusState = async (cardView: CardView, state: boolean[]): Promise<void> => {
  for (let idx = 0; idx < state.length; idx += 1) {
    const card = expect(cardView.getCard(idx).element);

    await (state[idx] ? card : card.not).toBeFocused();
  }
};

// TODO: Add card inner KBN tests after editing will be ready
test.describe('KeyboardNavigation.ContentView', () => {
  [
    {
      groupName: 'arrows',
      cases: [
        { caseName: 'arrows -> same first item', keys: ['ArrowRight', 'ArrowLeft'], result: getResultMatrix(1, 1) },
        { caseName: 'arrows -> left item', keys: ['ArrowLeft'], result: getResultMatrix(1, 0) },
        { caseName: 'arrows -> right item', keys: ['ArrowRight'], result: getResultMatrix(1, 2) },
        { caseName: 'arrows -> top item', keys: ['ArrowUp'], result: getResultMatrix(0, 1) },
        { caseName: 'arrows -> bottom item', keys: ['ArrowDown'], result: getResultMatrix(2, 1) },
      ],
    },
    {
      groupName: 'arrows without overflow',
      cases: [
        { caseName: 'arrows -> no left overflow', keys: new Array(5).fill('ArrowLeft'), result: getResultMatrix(1, 0) },
        { caseName: 'arrows -> no right overflow', keys: new Array(5).fill('ArrowRight'), result: getResultMatrix(1, 2) },
        { caseName: 'arrows -> no top overflow', keys: new Array(5).fill('ArrowUp'), result: getResultMatrix(0, 1) },
        { caseName: 'arrows -> no bottom overflow', keys: new Array(5).fill('ArrowDown'), result: getResultMatrix(2, 1) },
      ],
    },
    {
      groupName: 'Home and End',
      cases: [
        { caseName: 'first in same row', keys: ['Home'], result: getResultMatrix(1, 0) },
        { caseName: 'last in same row', keys: ['End'], result: getResultMatrix(1, 2) },
        { caseName: 'first in first row', keys: ['Control+Home'], result: getResultMatrix(0, 0) },
        { caseName: 'last in last row', keys: ['Control+End'], result: getResultMatrix(2, 2) },
      ],
    },
  ].forEach(({ groupName, cases }) => {
    test(`Should move between cards: ${groupName}`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const firstCard = cardView.getCard(4);

      for (const { caseName, keys, result } of cases) {
        await test.step(caseName, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
            columns: ['id'],
            keyExpr: 'id',
            paging: {
              pageSize: 9,
            },
            height: 700,
          });

          await firstCard.element.click();
          for (const key of keys) {
            await page.keyboard.press(key);
          }

          await expectFocusState(cardView, result);
        });
      }
    });
  });

  test('Should change page to the previous one and focus first card', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      paging: {
        pageSize: 3,
        pageIndex: 1,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    await expect(firstCard.getFieldValueCell('Id')).toHaveText('4');

    await firstCard.element.click();
    await page.keyboard.press('PageUp');

    await expectFocusState(cardView, [true, false, false]);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('0');
  });

  test('Should change page to the next one and focus first card', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      paging: {
        pageSize: 3,
        pageIndex: 1,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(1);

    await expect(firstCard.getFieldValueCell('Id')).toHaveText('4');

    await firstCard.element.click();
    await page.keyboard.press('PageDown');

    await expectFocusState(cardView, [true, false, false]);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('6');
  });

  test('Should do nothing if pageup pressed on first page', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      paging: {
        pageSize: 3,
        pageIndex: 0,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(2);

    await expect(firstCard.getFieldValueCell('Id')).toHaveText('2');

    await firstCard.element.click();
    await page.keyboard.press('PageUp');

    await expectFocusState(cardView, [false, false, true]);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('0');
  });

  test('Should do nothing if pagedown pressed on last page', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      paging: {
        pageSize: 3,
        pageIndex: 2,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(2);

    await expect(firstCard.getFieldValueCell('Id')).toHaveText('8');

    await firstCard.element.click();
    await page.keyboard.press('PageDown');

    await expectFocusState(cardView, [false, false, true]);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('6');
  });

  test('Should move focus to the first header item by Shift+Tab', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx, A: `A_${idx}` })),
      columns: ['id', 'A'],
      keyExpr: 'id',
      paging: {
        pageSize: 9,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getCard(4).element.click();
    await page.keyboard.press('Shift+Tab');

    await expect(cardView.getHeaderPanel().getHeaderItem(0).element).toBeFocused();
  });

  test('Should move focus out of the cards by Tab', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: new Array(9).fill(undefined).map((_, idx) => ({ id: idx })),
      columns: ['id'],
      keyExpr: 'id',
      paging: {
        pageSize: 9,
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await addFocusableElementAfter(page, DEFAULT_SELECTOR);

    await cardView.getCard(4).element.click();
    await page.keyboard.press('Tab');

    await expect(page.locator(FOCUSABLE_END_SELECTOR)).toBeFocused();
  });
});
