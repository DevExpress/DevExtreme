import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import {
  addFocusableElementAfter,
  addFocusableElementBefore,
  FOCUSABLE_END_SELECTOR,
  FOCUSABLE_START_SELECTOR,
} from '../../../helpers/domUtils';
import HtmlEditor from '../../../models/htmlEditor';

test.use({ libraries: ['quill'] });

test.describe('HtmlEditor - focus escape', () => {
  test('Ctrl+Shift+Down should move focus to the next focusable element outside the editor', async ({ page }) => {
    await createWidget(page, 'dxHtmlEditor', { value: '<p>test</p>' });
    await addFocusableElementBefore(page, DEFAULT_SELECTOR);
    await addFocusableElementAfter(page, DEFAULT_SELECTOR);

    const htmlEditor = new HtmlEditor(page, DEFAULT_SELECTOR);

    await htmlEditor.content.click();
    await page.keyboard.press('Control+Shift+ArrowDown');

    await expect(page.locator(FOCUSABLE_END_SELECTOR)).toBeFocused();
  });

  test('Ctrl+Shift+Up should move focus to the previous focusable element when there is no toolbar', async ({ page }) => {
    await createWidget(page, 'dxHtmlEditor', { value: '<p>test</p>' });
    await addFocusableElementBefore(page, DEFAULT_SELECTOR);
    await addFocusableElementAfter(page, DEFAULT_SELECTOR);

    const htmlEditor = new HtmlEditor(page, DEFAULT_SELECTOR);

    await htmlEditor.content.click();
    await page.keyboard.press('Control+Shift+ArrowUp');

    await expect(page.locator(FOCUSABLE_START_SELECTOR)).toBeFocused();
  });

  test('Ctrl+Shift+Up should move focus into the toolbar when it is present', async ({ page }) => {
    await createWidget(page, 'dxHtmlEditor', {
      value: '<p>test</p>',
      toolbar: { items: ['bold', 'italic'] },
    });
    await addFocusableElementBefore(page, DEFAULT_SELECTOR);
    await addFocusableElementAfter(page, DEFAULT_SELECTOR);

    const htmlEditor = new HtmlEditor(page, DEFAULT_SELECTOR);

    await htmlEditor.content.click();
    await page.keyboard.press('Control+Shift+ArrowUp');

    await htmlEditor.getToolbarItem('bold').expectFocused();
  });
});
