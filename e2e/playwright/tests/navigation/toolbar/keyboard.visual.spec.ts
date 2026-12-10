import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import Toolbar from '../../../models/toolbar';
import { expectItemHasFocus } from './utils';

test.describe('Toolbar_keyboard_navigation', () => {
  test('Arrow / Home / End skip disabled items and the focus border lands on the right item', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'externalBefore');
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'toolbar');

    await createWidget(page, 'dxButton', { text: 'External Before' }, '#externalBefore');

    const labels = ['E1', 'E2', 'D1', 'D2', 'E3', 'E4', 'D3', 'D4'];
    const disabledIndexes = new Set([2, 3, 6, 7]);

    await createWidget(page, 'dxToolbar', {
      items: labels.map((text, index) => ({
        location: 'before',
        widget: 'dxButton',
        options: {
          text,
          focusStateEnabled: true,
          disabled: disabledIndexes.has(index),
        },
      })),
    }, '#toolbar');

    const externalBefore = page.locator('#externalBefore');
    const toolbar = new Toolbar(page, '#toolbar');

    await externalBefore.click();
    await page.keyboard.press('Tab');
    await expectItemHasFocus(toolbar.getItem(0), true, 'Tab -> item[0] (first enabled)');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expectItemHasFocus(toolbar.getItem(4), true, 'ArrowRight x2 -> item[4] (5th item, disabled items skipped)');

    await page.keyboard.press('Home');
    await expectItemHasFocus(toolbar.getItem(0), true, 'Home -> item[0] (1st item)');

    await page.keyboard.press('End');
    await expectItemHasFocus(toolbar.getItem(5), true, 'End -> item[5] (6th item, trailing disabled items skipped)');

    await testScreenshot(
      page,
      'Toolbar focus border on item after Arrow-Home-End navigation with disabled items.png',
      { element: DEFAULT_SELECTOR },
    );
  });

  test('RTL: focus border appears on keyboard navigation but not on mouse click; ArrowLeft moves to the logical next item', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'externalBefore');
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'toolbar');

    await setAttribute(page, DEFAULT_SELECTOR, 'dir', 'rtl');

    await createWidget(page, 'dxButton', { text: 'External Before' }, '#externalBefore');

    await createWidget(page, 'dxToolbar', {
      rtlEnabled: true,
      items: [
        {
          location: 'before',
          widget: 'dxButton',
          options: { text: 'A', focusStateEnabled: true },
        },
        {
          location: 'before',
          widget: 'dxButton',
          options: { text: 'B', focusStateEnabled: true },
        },
        {
          location: 'before',
          widget: 'dxButton',
          options: { text: 'C', focusStateEnabled: true },
        },
      ],
    }, '#toolbar');

    const externalBefore = page.locator('#externalBefore');
    const toolbar = new Toolbar(page, '#toolbar');

    await externalBefore.click();
    await page.keyboard.press('Tab');
    await expectItemHasFocus(toolbar.getItem(0), true, 'Tab -> item[0] (first item in logical order)');

    await page.keyboard.press('ArrowLeft');
    await expectItemHasFocus(toolbar.getItem(1), true, 'ArrowLeft in RTL moves focus to the logical-next item[1]');

    await testScreenshot(
      page,
      'Toolbar RTL focus border visible after keyboard navigation.png',
      { element: DEFAULT_SELECTOR },
    );

    await toolbar.getItem(2).click();
    await expectItemHasFocus(toolbar.getItem(2), true, 'mouse click -> item[2] becomes the focused item');

    await testScreenshot(
      page,
      'Toolbar RTL no focus border after mouse click.png',
      { element: DEFAULT_SELECTOR },
    );
  });
});
