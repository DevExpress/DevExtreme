import { randomUUID } from 'node:crypto';
import type { ButtonStyle } from 'devextreme/common';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

const DROP_DOWN_BUTTON_CLASS = 'dx-dropdownbutton';
const BUTTON_GROUP_CLASS = 'dx-buttongroup';

const stylingModes: ButtonStyle[] = ['text', 'outlined', 'contained'];
const types = ['normal', 'default', 'danger', 'success'];

test.describe('Drop Down Button', () => {
  [undefined, 120].forEach((width) => {
    types.forEach((type) => {
      if (width && type !== 'normal') {
        return;
      }

      test(`DropDownButton renders correctly, width=${width}, type=${type}`, async ({ page }) => {
        for (const rtlEnabled of [false, true]) {
          for (const stylingMode of stylingModes) {
            const captionId = `${stylingMode}-${rtlEnabled}`;

            await appendElementTo(page, DEFAULT_SELECTOR, 'div', captionId, { fontSize: '10px' });
            await page.evaluate(({ id, text }) => {
              $(`#${id}`).text(text);
            }, { id: captionId, text: `StylingMode: ${stylingMode}, rtlEnabled: ${rtlEnabled}` });

            for (const splitButton of [true, false]) {
              for (const showArrowIcon of [true, false]) {
                for (const icon of ['image', '']) {
                  for (const text of ['', 'Text']) {
                    const id = `dx${randomUUID()}`;

                    await appendElementTo(page, DEFAULT_SELECTOR, 'div', id);
                    await createWidget(page, 'dxDropDownButton', {
                      width,
                      rtlEnabled,
                      items: [{ text: 'text1' }, { text: 'text2' }],
                      displayExpr: 'text',
                      type,
                      text,
                      icon,
                      stylingMode,
                      showArrowIcon,
                      splitButton,
                    }, `#${id}`);
                  }
                }
              }
            }
          }
        }

        await insertStylesheetRulesToPage(page, `.${DROP_DOWN_BUTTON_CLASS}.dx-widget { display: inline-flex; vertical-align: middle; margin: 2px; } .${BUTTON_GROUP_CLASS} { vertical-align: middle; }`);

        await testScreenshot(page, `DropDownButton render${width ? ' with fixed width' : ''}${type !== 'normal' ? `, type=${type}` : ''}.png`);
      });
    });
  });

  [false, true].forEach((splitButton) => {
    test(`Button template, splitButton=${splitButton}`, async ({ page }) => {
      await createWidget(page, 'dxDropDownButton', (split) => ({
        splitButton: split,
        width: 200,
        template: () => $('<div>Custom text<i class="dx-icon-user"></i></div>'),
      }), DEFAULT_SELECTOR, { arg: splitButton });

      await testScreenshot(page, `Button template, splitButton=${splitButton}.png`, { element: DEFAULT_SELECTOR });
    });
  });
});
