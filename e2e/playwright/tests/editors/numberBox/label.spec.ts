import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { EditorStyle, TextEditorButton } from 'devextreme/common';
import type { NumberBoxPredefinedButton, Properties } from 'devextreme/ui/number_box';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import { isMaterial } from '../../../helpers/themeUtils';

const NUMBERBOX_CLASS = 'dx-numberbox';

const stylingModes: EditorStyle[] = ['outlined', 'underlined', 'filled'];
const buttonsList: (TextEditorButton | NumberBoxPredefinedButton)[][] = [
  ['clear'],
  [{ name: 'custom', location: 'after', options: { icon: 'home' } }, 'clear', 'spins'],
  ['clear', { name: 'custom', location: 'after', options: { icon: 'home' } }, 'spins'],
  ['clear', 'spins', { name: 'custom', location: 'after', options: { icon: 'home' } }],
  [{ name: 'custom', location: 'before', options: { icon: 'home' } }, 'clear', 'spins'],
];

const createNumberBox = async (page: Page, options?: Properties): Promise<string> => {
  const id = `dx${randomUUID()}`;

  await appendElementTo(page, DEFAULT_SELECTOR, 'div', id);
  await createWidget(page, 'dxNumberBox', {
    value: Math.PI,
    showClearButton: true,
    showSpinButtons: true,
    ...options,
  }, `#${id}`);

  return id;
};

test.describe('NumberBox_Label', () => {
  test.describe(() => {
    test.use({ browserSize: [350, 450] });

    test('Label for dxNumberBox', async ({ page, theme }) => {
      await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} { display: flex; flex-direction: column; width: 300px; height: 400px; gap: 8px; }`);

      if (isMaterial(theme)) {
        await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} .dx-widget, ${DEFAULT_SELECTOR} .dx-widget input { font-family: sans-serif; }`);
      }

      for (const stylingMode of stylingModes) {
        const options = {
          width: '100%',
          label: 'label text',
          stylingMode,
        };

        await createNumberBox(page, {
          ...options,
          // @ts-expect-error string instead of number
          value: 'text',
        });
        await createNumberBox(page, {
          ...options,
          value: 123,
        });
      }

      await testScreenshot(page, 'NumberBox label.png');
    });
  });

  test('NumberBox with buttons container', async ({ page }) => {
    await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} { display: flex; flex-wrap: wrap; } .${NUMBERBOX_CLASS} { width: 220px; margin: 2px; }`);

    for (const stylingMode of stylingModes) {
      for (const buttons of buttonsList) {
        await createNumberBox(page, { stylingMode, buttons });
      }

      await createNumberBox(page, { stylingMode, rtlEnabled: true });
      await createNumberBox(page, { stylingMode, isValid: false });
    }

    await testScreenshot(page, 'NumberBox render with buttons container.png');
  });
});
