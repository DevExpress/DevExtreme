import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setStyleAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('Radio Group', () => {
  test('Dot of Radio button placed in scaled container should have valid centering(T1165339)', async ({ page }) => {
    await setStyleAttribute(page, DEFAULT_SELECTOR, 'width: 600px; height: 100px;');

    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'radioGroup');
    await setStyleAttribute(page, '#radioGroup', 'transform: scale(0.7);');

    await createWidget(page, 'dxRadioGroup', {
      items: ['One', 'Two', 'Three'],
      value: 'Two',
    }, '#radioGroup');

    await testScreenshot(page, 'RadioGroup in scaled container.png', { element: DEFAULT_SELECTOR });
  });
});
