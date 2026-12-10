import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('SelectBox', () => {
  test('SelectBox: positioning content in the custom dropdown button', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'selectBox');
    await createWidget(page, 'dxSelectBox', () => ({
      items: ['item1', 'item2'],
      value: 'item1',
      dropDownButtonTemplate() {
        return '<span style="line-height: 1">X</span>';
      },
    }), DEFAULT_SELECTOR);

    await testScreenshot(page, 'SelectBox Customize DropDown Button.png', { element: DEFAULT_SELECTOR });
  });
});
