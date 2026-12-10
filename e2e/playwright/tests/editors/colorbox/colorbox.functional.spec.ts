import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import ColorBox from '../../../models/colorBox';

test.describe('Colorbox', () => {
  ['#00ffff', 'rgb(0,255,255)', 'rgba(0,255,255,1)', 'aqua'].forEach((inputText) => {
    ['Enter', 'Tab'].forEach((key) => {
      test(`input value=${inputText} should be formatted to rgba after apply on ${key.toLowerCase()} key press`, async ({ page }) => {
        await createWidget(page, 'dxColorBox', {
          editAlphaChannel: true,
        }, DEFAULT_SELECTOR);

        const colorBox = new ColorBox(page, DEFAULT_SELECTOR);
        const expectedValue = 'rgba(0, 255, 255, 1)';

        await colorBox.input.click();
        await colorBox.input.pressSequentially(inputText);
        await page.keyboard.press(key);

        await expect.poll(() => colorBox.option('text')).toBe(expectedValue);
        await expect.poll(() => colorBox.option('value')).toBe(expectedValue);
      });
    });
  });
});
