import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import { expectClass } from '../../../models/internal/classMatcher';
import Toolbar from '../../../models/toolbar';

const BUTTON_CLASS = 'dx-button';
const ACTIVE_STATE_CLASS = 'dx-state-active';
const HOVER_STATE_CLASS = 'dx-state-hover';
const FOCUSED_STATE_CLASS = 'dx-state-focused';

// Opens the menu, shoots its content, then shoots it again with every list item in each state.

test.describe('Toolbar_OverflowMenu', () => {
  test('Drop down button should lost hover and active state', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'toolbar');
    await appendElementTo(page, DEFAULT_SELECTOR, 'button', 'button', {
      width: '50px', height: '50px', backgroundColor: 'steelblue', marginTop: '400px',
    });

    await createWidget(page, 'dxToolbar', {
      allowKeyboardNavigation: false,
      items: [
        { text: 'item1', locateInMenu: 'always' },
        { text: 'item2', locateInMenu: 'always' },
        { text: 'item3', locateInMenu: 'always' }],
    }, '#toolbar');

    const toolbar = new Toolbar(page, '#toolbar');
    const dropDownMenu = toolbar.getOverflowMenu();

    await dropDownMenu.element.dispatchEvent('mousedown');
    await dropDownMenu.expectActive();
    await dropDownMenu.expectFocused(false);
    await dropDownMenu.expectHovered(false);
    await dropDownMenu.element.dispatchEvent('mouseup');
    await dropDownMenu.expectActive(false);
    await dropDownMenu.expectFocused(false);
    await dropDownMenu.expectHovered(false);

    await dropDownMenu.element.click();
    await dropDownMenu.expectActive(false);
    await dropDownMenu.expectHovered();

    await page.locator('#button').hover();
    await dropDownMenu.expectHovered(false);
    await dropDownMenu.expectFocused(false);
    await dropDownMenu.expectActive(false);

    await page.locator('#button').click();
    await dropDownMenu.expectHovered(false);
    await dropDownMenu.expectFocused(false);
    await dropDownMenu.expectActive(false);
  });

  test('ButtonGroup item should not have hover and active state', async ({ page }) => {
    await createWidget(page, 'dxToolbar', {
      items: [
        {
          location: 'before',
          locateInMenu: 'always',
          widget: 'dxButtonGroup',
          options: {
            items: [{
              icon: 'alignleft',
              text: 'Align left',
            },
            {
              icon: 'aligncenter',
              text: 'Center',
            }],
            selectionMode: 'single',
          },
        },
      ],
    });

    const toolbar = new Toolbar(page, DEFAULT_SELECTOR);
    const overflowMenu = toolbar.getOverflowMenu();

    await overflowMenu.element.click();

    const { items } = overflowMenu.getList();

    await expect(items).toHaveCount(1);

    const item = items.nth(0);
    const button = item.locator(`.${BUTTON_CLASS}`).first();

    await button.hover();
    await button.dispatchEvent('mousedown');
    await expectClass(item, ACTIVE_STATE_CLASS, false);
    await expectClass(item, FOCUSED_STATE_CLASS, false);
    await expectClass(item, HOVER_STATE_CLASS, false);
    await expectClass(button, ACTIVE_STATE_CLASS, false);
    await expectClass(button, FOCUSED_STATE_CLASS);
    await expectClass(button, HOVER_STATE_CLASS);

    await button.dispatchEvent('mouseup');
    await expectClass(item, ACTIVE_STATE_CLASS, false);
    await expectClass(item, FOCUSED_STATE_CLASS, false);
    await expectClass(item, HOVER_STATE_CLASS, false);
    await expectClass(button, ACTIVE_STATE_CLASS, false);
    await expectClass(button, FOCUSED_STATE_CLASS);
    await expectClass(button, HOVER_STATE_CLASS);

    await expect.poll(() => overflowMenu.option('opened')).toBe(true);
    await button.click();
    await expect.poll(() => overflowMenu.option('opened')).toBe(false);
  });

  test('Click on overflow button should prevent popup\'s hideOnOutsideClick', async ({ page }) => {
    await createWidget(page, 'dxToolbar', {
      items: [
        { text: 'item1', locateInMenu: 'always' },
        { text: 'item2', locateInMenu: 'always' },
        { text: 'item3', locateInMenu: 'always' },
      ],
    });

    const toolbar = new Toolbar(page, DEFAULT_SELECTOR);
    const menu = toolbar.getOverflowMenu();

    await menu.element.click();
    await expect(menu.getPopup().getWrapper()).toHaveCount(1);

    await menu.element.click();
    await expect(menu.getPopup().getWrapper()).toHaveCount(0);
  });
});
