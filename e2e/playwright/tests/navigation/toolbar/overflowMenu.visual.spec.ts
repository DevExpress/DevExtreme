import type { Page } from '@playwright/test';
import type { Item as ButtonGroupItem } from 'devextreme/ui/button_group';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { removeClassAttribute, setClassAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import Toolbar from '../../../models/toolbar';

const ACTIVE_STATE_CLASS = 'dx-state-active';
const HOVER_STATE_CLASS = 'dx-state-hover';
const FOCUSED_STATE_CLASS = 'dx-state-focused';

const stylingModes = ['text', 'outlined', 'contained'];
const buttonTypes = ['danger', 'default', 'normal', 'success'];
const stateClasses = [FOCUSED_STATE_CLASS, HOVER_STATE_CLASS, ACTIVE_STATE_CLASS];

// Opens the menu, shoots its content, then shoots it again with every list item in each state.
const testMenuStates = async (page: Page, baseName: string): Promise<void> => {
  const toolbar = new Toolbar(page, DEFAULT_SELECTOR);

  await toolbar.getOverflowMenu().element.click();

  const targetContainer = toolbar.getOverflowMenu().getPopup().getContent()
    .first();

  await testScreenshot(page, `${baseName}.png`, { element: targetContainer });

  const { items } = toolbar.getOverflowMenu().getList();
  const count = await items.count();
  const listItems = Array.from({ length: count }, (_, index) => items.nth(index));

  for (const state of stateClasses) {
    for (const item of listItems) {
      await setClassAttribute(page, item, state);
    }

    const stateName = state.replace('dx-state-', '');
    await testScreenshot(page, `${baseName} ${stateName}.png`, { element: targetContainer });

    for (const item of listItems) {
      await removeClassAttribute(page, item, state);
    }
  }
};

test.describe('Toolbar_OverflowMenu', () => {
  test('Toolbar buttons in menu appearance', async ({ page }) => {
    await createWidget(page, 'dxToolbar', {
      width: 50,
      multiline: false,
      allowKeyboardNavigation: false,
      items: stylingModes.flatMap((stylingMode) => buttonTypes.map((type) => ({
        widget: 'dxButton',
        locateInMenu: 'always',
        options: {
          stylingMode,
          text: `Button ${stylingMode}`,
          type,
          icon: 'home',
        },
      }))),
    });

    await testMenuStates(page, 'Toolbar buttons in menu');
  });

  test('Toolbar buttons as custom template appearance', async ({ page }) => {
    await createWidget(page, 'dxToolbar', ({ modes, types }) => ({
      allowKeyboardNavigation: false,
      width: 50,
      multiline: false,
      items: modes.flatMap((stylingMode) => types.map((type) => ({
        locateInMenu: 'always',
        template: () => ($('<div>') as any).dxButton({
          stylingMode,
          text: `Button ${stylingMode}`,
          type,
          icon: 'home',
        }),
      }))),
    }), undefined, { arg: { modes: stylingModes, types: buttonTypes } });

    await testMenuStates(page, 'Toolbar buttons as custom template in menu');
  });

  test('Toolbar button group appearance', async ({ page }) => {
    await createWidget(page, 'dxToolbar', {
      allowKeyboardNavigation: false,
      width: 50,
      items: stylingModes.map((stylingMode) => {
        const buttons: ButtonGroupItem[] = buttonTypes.map((type) => ({
          text: `ButtonGroup ${stylingMode}`,
          type,
          icon: 'home',
        }));

        return {
          widget: 'dxButtonGroup',
          locateInMenu: 'always',
          options: {
            stylingMode,
            items: buttons,
          },
        };
      }),
    });

    await testMenuStates(page, 'Toolbar buttonGroup in menu');
  });

  test('Toolbar button group as custom template appearance', async ({ page }) => {
    await createWidget(page, 'dxToolbar', ({ modes, types }) => ({
      allowKeyboardNavigation: false,
      width: 50,
      items: modes.map((stylingMode) => {
        const buttons = types.map((type) => ({
          text: `${stylingMode[0].toUpperCase()}${stylingMode.slice(1)}`,
          type,
          icon: 'home',
        }));

        return {
          locateInMenu: 'always',
          template: () => ($('<div>') as any).dxButtonGroup({
            width: 490,
            stylingMode,
            items: buttons,
          }),
        };
      }),
    }), undefined, { arg: { modes: stylingModes, types: buttonTypes } });

    await testMenuStates(page, 'Toolbar buttonGroup as custom template in menu');
  });
});
