import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { addFocusableElementBefore, FOCUSABLE_START_SELECTOR } from '../../../helpers/domUtils';
import { pointWithin } from '../../../helpers/dragUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';

test.describe('CardView - ContextMenu Behavior', () => {
  test('Context menu should be shown at the mouse cursor', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [{ ID: 1 }],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerItem = cardView.getHeaderPanel().getHeaderItem(0).element;
    const { x, y } = await pointWithin(headerItem, -10, -10);

    await page.mouse.click(x, y, { button: 'right' });

    await testScreenshot(page, 'card-view_context-menu_mouse-click_position.png', { element: cardView.element });
  });

  test('Context menu should be shown at center of the header item if shown with the keyboard', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [{ ID: 1 }],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await addFocusableElementBefore(page, DEFAULT_SELECTOR);

    await page.locator(FOCUSABLE_START_SELECTOR).click();
    await page.keyboard.press('Tab');
    await expect(cardView.getHeaderPanel().getHeaderItem(0).element).toBeFocused();
    await page.keyboard.press('ContextMenu');

    await testScreenshot(page, 'card-view_context-menu_keyboard_position.png', { element: cardView.element });
  });
});
