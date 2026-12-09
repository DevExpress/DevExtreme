import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setStyleAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import SelectBox from '../../../models/selectBox';

test.describe('SelectBox placeholder', () => {
  test('Placeholder is visible after items option change when value is not chosen (T1099804)', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'selectBox');
    await setStyleAttribute(page, DEFAULT_SELECTOR, 'box-sizing: border-box; width: 300px; height: 100px; padding: 8px;');
    await createWidget(page, 'dxSelectBox', {
      width: '100%',
      placeholder: 'Choose a value',
    }, '#selectBox');

    const selectBox = new SelectBox(page, '#selectBox');

    await selectBox.option('items', [1, 2, 3]);
    await testScreenshot(page, 'SelectBox placeholder after items change if value is not choosen.png', { element: DEFAULT_SELECTOR });
  });
});
