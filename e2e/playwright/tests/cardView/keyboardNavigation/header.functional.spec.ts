import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { addFocusableElementBefore } from '../../../helpers/domUtils';
import CardView from '../../../models/cardView';
import type HeaderPanel from '../../../models/cardView/headerPanel';

const FOCUSABLE_START = '#focusable-start';

const expectFocusState = async (headerPanel: HeaderPanel, state: boolean[]): Promise<void> => {
  for (let idx = 0; idx < state.length; idx += 1) {
    const item = expect(headerPanel.getHeaderItem(idx).element);

    await (state[idx] ? item : item.not).toBeFocused();
  }
};

const getFieldTexts = (
  cardView: CardView,
  caption: string,
): Promise<(string | null)[]> => Promise.all(
  [0, 1, 2, 3].map((idx) => cardView.getCard(idx).getFieldValueCell(caption).textContent()),
);

// NOTE: TestCafe cannot trigger "pressKey" on some specific element
// It triggers this event on document level and process keyboard navigation action immediately.
// Therefore, it's impossible to test switching focus between areas in TestCafe
// Because this feature works with event bubbling + inert attribute
test.describe('KeyboardNavigation.Header', () => {
  test('Should navigate between items by arrows', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        {
          id: 0, A: 'A_0', B: 'B_0', C: 'C_0',
        },
      ],
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await headerPanel.getHeaderItem(0).element.click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');

    await expectFocusState(headerPanel, [false, false, true]);
  });

  test('Should focus item by click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        {
          id: 0, A: 'A_0', B: 'B_0', C: 'C_0',
        },
      ],
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await headerPanel.getHeaderItem(1).element.click();

    await expectFocusState(headerPanel, [false, true, false]);
  });

  test('Should continue arrow navigation from last focused item', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        {
          id: 0, A: 'A_0', B: 'B_0', C: 'C_0',
        },
      ],
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await headerPanel.getHeaderItem(1).element.click();
    await page.keyboard.press('ArrowRight');

    await expectFocusState(headerPanel, [false, false, true]);
  });

  test('Should enable sorting by Enter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 1 },
        { id: 0 },
        { id: 3 },
        { id: 2 },
      ],
      columns: ['id'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START).click();
    await page.keyboard.press('Tab');
    await expect(headerPanel.getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('Enter');

    await expect.poll(() => getFieldTexts(cardView, 'Id')).toEqual(['0', '1', '2', '3']);
  });

  test('Should switch sorting by Enter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 1 },
        { id: 0 },
        { id: 3 },
        { id: 2 },
      ],
      columns: ['id'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START).click();
    await page.keyboard.press('Tab');
    await expect(headerPanel.getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    await expect.poll(() => getFieldTexts(cardView, 'Id')).toEqual(['3', '2', '1', '0']);
  });

  test('Should clear sorting by ctrl+Enter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 1 },
        { id: 0 },
        { id: 3 },
        { id: 2 },
      ],
      columns: ['id'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START).click();
    await page.keyboard.press('Tab');
    await expect(headerPanel.getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('Enter');

    await expect.poll(() => getFieldTexts(cardView, 'Id')).toEqual(['0', '1', '2', '3']);

    await page.keyboard.press('Control+Enter');

    await expect.poll(() => getFieldTexts(cardView, 'Id')).toEqual(['1', '0', '3', '2']);
  });

  test('Should enable multi field sorting by shift+Enter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 1, A: 1 },
        { id: 0, A: 1 },
        { id: 3, A: 0 },
        { id: 2, A: 0 },
      ],
      columns: ['id', 'A'],
      keyExpr: 'id',
      sorting: {
        mode: 'multiple',
      },
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START).click();
    await page.keyboard.press('Tab');
    await expect(headerPanel.getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+Enter');

    await expect.poll(() => getFieldTexts(cardView, 'A')).toEqual(['0', '0', '1', '1']);
    await expect.poll(() => getFieldTexts(cardView, 'Id')).toEqual(['2', '3', '0', '1']);
  });

  test('Should open header filter by alt+ArrowDown', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 1 },
        { id: 0 },
        { id: 3 },
        { id: 2 },
      ],
      columns: ['id'],
      keyExpr: 'id',
      height: 700,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START).click();
    await page.keyboard.press('Tab');
    await expect(headerPanel.getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('Alt+ArrowDown');

    const popup = cardView.getHeaderFilterPopup();

    await expect(popup.element).toBeAttached();
  });
});
