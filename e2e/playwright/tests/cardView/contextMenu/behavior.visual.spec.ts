import type { Locator } from '@playwright/test';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { pointWithin } from '../../../helpers/dragUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';

const triggerCustomContextMenu = (element: Locator): Promise<void> => element.evaluate((node) => {
  const rect = node.getBoundingClientRect();
  const xPosition = rect.left + rect.width / 2;
  const yPosition = rect.top + rect.height / 2;

  const event = new MouseEvent('contextmenu');
  /*
    Note: By default, TestCafe sets the pageX and pageY properties of MouseEvent to 0.
    There is no supported way to define custom pageX and pageY values for the contextmenu event.
    Additionally, TestCafe does not support system keys, so triggering combinations like Shift+F10
    or the Context Menu key is not possible.
  */
  Object.defineProperty(event, 'pageX', { value: xPosition });
  Object.defineProperty(event, 'pageY', { value: yPosition });

  node.dispatchEvent(event);
});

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

    await triggerCustomContextMenu(cardView.getHeaderPanel().getHeaderItem(0).element);
    await testScreenshot(page, 'card-view_context-menu_keyboard_position.png', { element: cardView.element });
  });
});
