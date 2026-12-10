import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import Toolbar from '../../../models/toolbar';
import { expectItemHasFocus } from './utils';

const toolbarWidgets = [
  {
    widget: 'dxButton',
    options: { text: 'Button' },
  },
  {
    widget: 'dxTextBox',
    options: { value: 'text', showClearButton: false },
  },
  {
    widget: 'dxAutocomplete',
    options: { value: 'auto', showClearButton: false },
  },
  {
    widget: 'dxCheckBox',
    options: { value: true },
  },
  {
    widget: 'dxDateBox',
    options: {
      value: new Date(2021, 9, 17),
      openOnFieldClick: false,
      showClearButton: false,
      showDropDownButton: false,
    },
  },
  {
    widget: 'dxSelectBox',
    options: {
      items: ['Item 1', 'Item 2'],
      value: 'Item 1',
      showClearButton: false,
      showDropDownButton: false,
    },
  },
  {
    widget: 'dxMenu',
    options: {
      items: [{ text: 'Menu Item 1' }, { text: 'Menu Item 2' }],
    },
  },
  {
    widget: 'dxTabs',
    options: {
      items: [{ text: 'Tab 1' }, { text: 'Tab 2' }],
    },
  },
  {
    widget: 'dxButtonGroup',
    options: {
      items: [{ text: 'Left' }, { text: 'Right' }],
    },
  },
  {
    widget: 'dxDropDownButton',
    options: {
      text: 'Drop',
      items: [{ text: 'Action 1' }, { text: 'Action 2' }],
    },
  },
] as const;

const setupOverflowMenuFixture = async (page: Page): Promise<void> => {
  await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'toolbar');
  await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'externalAfter');

  await createWidget(page, 'dxToolbar', {
    items: [
      { widget: 'dxButton', locateInMenu: 'never', options: { text: 'Visible' } },
      { widget: 'dxButton', locateInMenu: 'always', options: { text: 'Menu A' } },
      { widget: 'dxButton', locateInMenu: 'always', options: { text: 'Menu B' } },
    ],
  }, '#toolbar');

  await createWidget(page, 'dxButton', { text: 'External After' }, '#externalAfter');
};

test.describe('Toolbar_keyboard_navigation', () => {
  test('Tab inside overflow menu closes popup and moves focus past the toolbar', async ({ page }) => {
    await setupOverflowMenuFixture(page);

    const externalAfter = page.locator('#externalAfter');
    const toolbar = new Toolbar(page, '#toolbar');
    const menu = toolbar.getOverflowMenu();

    await menu.element.click();
    await expect.poll(() => menu.option('opened')).toBe(true);

    await page.keyboard.press('Tab');

    await expect.poll(() => menu.option('opened')).toBe(false);
    await expect(externalAfter).toBeFocused();
  });

  test('Outside click closes overflow menu without stealing focus to overflow button', async ({ page }) => {
    await setupOverflowMenuFixture(page);

    const externalAfter = page.locator('#externalAfter');
    const toolbar = new Toolbar(page, '#toolbar');
    const menu = toolbar.getOverflowMenu();

    await menu.element.click();
    await expect.poll(() => menu.option('opened')).toBe(true);

    await externalAfter.click();

    await expect.poll(() => menu.option('opened')).toBe(false);
    await expect(externalAfter).toBeFocused();
    await menu.expectFocused(false);
  });

  toolbarWidgets.forEach(({ widget, options }) => {
    test(`${widget}: Tab leaves and Shift+Tab returns focus`, async ({ page }) => {
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'externalBefore');
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'toolbar');
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'externalAfter');

      await createWidget(page, 'dxButton', {
        text: 'External Before',
      }, '#externalBefore');

      await createWidget(page, 'dxToolbar', {
        items: [
          {
            location: 'before',
            widget: 'dxButton',
            options: { text: 'Prev', focusStateEnabled: true },
          },
          {
            location: 'before',
            widget,
            options: { ...options, focusStateEnabled: true },
          },
          {
            location: 'before',
            widget: 'dxButton',
            options: { text: 'Next', focusStateEnabled: true },
          },
        ],
      }, '#toolbar');

      await createWidget(page, 'dxButton', {
        text: 'External After',
      }, '#externalAfter');

      const externalBefore = page.locator('#externalBefore');
      const externalAfter = page.locator('#externalAfter');
      const toolbar = new Toolbar(page, '#toolbar');

      await externalBefore.click();
      await expect(externalBefore, 'external before button should be focused').toBeFocused();

      await page.keyboard.press('Tab');
      await expectItemHasFocus(toolbar.getItem(0), true, 'first toolbar item should be focused after Tab');

      await page.keyboard.press('ArrowRight');
      await expectItemHasFocus(toolbar.getItem(1), true, `${widget} should be focused after arrow right`);

      await page.keyboard.press('Tab');
      await expect(externalAfter, 'external after button should be focused after Tab').toBeFocused();

      await page.keyboard.press('Shift+Tab');
      await expectItemHasFocus(toolbar.getItem(1), true, `${widget} should be focused after Shift+Tab`);
    });
  });
});
