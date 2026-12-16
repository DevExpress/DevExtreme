import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setStyleAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('Colorbox', () => {
  test('Colorbox should display full placeholder', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'colorBox');
    await setStyleAttribute(page, DEFAULT_SELECTOR, 'box-sizing: border-box; width: 300px; height: 100px; padding: 8px;');
    await createWidget(page, 'dxColorBox', {
      width: '100%',
      placeholder: 'I am a very long placeholder',
    }, '#colorBox');

    await testScreenshot(page, 'Colorbox with placeholder.png', { element: DEFAULT_SELECTOR });
  });
});
