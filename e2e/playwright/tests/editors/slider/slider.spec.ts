import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { setClassAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('Slider', () => {
  test('Slider appearance', async ({ page }) => {
    await createWidget(page, 'dxSlider', {
      tooltip: {
        enabled: true,
        showMode: 'always',
        position: 'bottom',
      },
    });

    await testScreenshot(page, 'slider-appearance.png', { element: DEFAULT_SELECTOR });
  });

  [
    { name: 'default', handleClass: '' },
    { name: 'hover', handleClass: 'dx-state-hover' },
    { name: 'focused', handleClass: 'dx-state-focused' },
  ].forEach(({ name, handleClass }) => {
    test(`Slider invalid, ${name}`, async ({ page }) => {
      await createWidget(page, 'dxSlider', { value: 40, isValid: false });

      if (handleClass) {
        await setClassAttribute(page, `${DEFAULT_SELECTOR} .dx-slider-handle`, handleClass);
      }

      await testScreenshot(page, `slider-invalid-${name}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  test('RangeSlider invalid, start hover, end focused', async ({ page }) => {
    await createWidget(page, 'dxRangeSlider', { start: 20, end: 80, isValid: false });

    await setClassAttribute(page, `${DEFAULT_SELECTOR} .dx-rangeslider-start-handle`, 'dx-state-hover');
    await setClassAttribute(page, `${DEFAULT_SELECTOR} .dx-rangeslider-end-handle`, 'dx-state-focused');

    await testScreenshot(page, 'rangeslider-invalid-states.png', { element: DEFAULT_SELECTOR });
  });
});
