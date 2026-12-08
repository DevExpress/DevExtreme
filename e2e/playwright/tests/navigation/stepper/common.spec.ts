import type { Item, Properties } from 'devextreme/ui/stepper';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import Stepper from '../../../models/stepper';

const commonItems: Item[] = [
  { icon: 'cart', label: 'Cart' },
  { icon: 'clipboardtasklist', label: 'Shipping Info' },
  { icon: 'gift', label: 'Promo Code', optional: true },
  { icon: 'packagebox', label: 'Checkout' },
  { icon: 'checkmarkcircle', label: 'Ordered' },
];

test.describe('Stepper_common', () => {
  (['horizontal', 'vertical'] as const).forEach((orientation) => {
    test(`Stepper common properties (orientation=${orientation})`, async ({ page }) => {
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper');
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper2');

      const containerStyle = orientation === 'horizontal' ? 'width: 800px; flex-direction: column;' : 'height: 600px; width: 400px';
      await setAttribute(page, DEFAULT_SELECTOR, 'style', `display: flex; gap: 40px; ${containerStyle}`);

      const stepperOptions = {
        selectedIndex: 4,
        orientation,
        dataSource: commonItems,
      };

      const stepperRTLOptions = {
        ...stepperOptions,
        rtlEnabled: true,
      };

      await createWidget(page, 'dxStepper', stepperOptions, '#stepper');
      await createWidget(page, 'dxStepper', stepperRTLOptions, '#stepper2');

      await testScreenshot(page, `Stepper orient=${orientation}.png`, {
        element: DEFAULT_SELECTOR,
      });
    });
  });

  test('Stepper text overflow in horizontal orientation', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper');
    await setAttribute(page, DEFAULT_SELECTOR, 'style', 'width: 200px; height: 150px; overflow: auto;');

    await appendElementTo(page, '#otherContainer', 'div', 'stepper2');
    await setAttribute(page, '#otherContainer', 'style', 'width: 400px; height: 150px; overflow: auto;');

    await setAttribute(page, '#parentContainer', 'style', 'width: 400px;');

    const stepperOptions = {
      dataSource: commonItems,
    };

    await createWidget(page, 'dxStepper', stepperOptions, '#stepper');
    await createWidget(page, 'dxStepper', stepperOptions, '#stepper2');

    await testScreenshot(page, 'Stepper text overflow orient=horizontal.png', { element: '#parentContainer' });
  });

  test('Stepper text overflow in vertical orientation', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper');
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper2');
    await setAttribute(page, DEFAULT_SELECTOR, 'style', 'display: flex; gap: 40px; width: 400px');

    const stepperOptions: Properties = {
      dataSource: commonItems,
      width: 120,
      height: 400,
      orientation: 'vertical',
    };

    const stepperRTLOptions = {
      ...stepperOptions,
      rtlEnabled: true,
    };

    await createWidget(page, 'dxStepper', stepperOptions, '#stepper');
    await createWidget(page, 'dxStepper', stepperRTLOptions, '#stepper2');

    await testScreenshot(page, 'Stepper text overflow orient=vertical.png', { element: DEFAULT_SELECTOR });
  });

  [true, false].forEach((selectOnFocus) => {
    test(`Stepper item states (selectOnFocus=${selectOnFocus})`, async ({ page }) => {
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper');
      await setAttribute(page, DEFAULT_SELECTOR, 'style', 'width: 800px; height: 150px;');

      const dataSource: Item[] = [
        { label: 'Default' },
        { label: 'Valid', isValid: true, optional: true },
        { label: 'Invalid', isValid: false, optional: true },
        {
          label: 'Disabled', icon: 'packagebox', disabled: true, optional: true,
        },
        { label: 'Disabled Valid', disabled: true, isValid: true },
        { label: 'Disabled Invalid', disabled: true, isValid: false },
        { label: 'With Text', text: 'T', optional: true },
      ];

      await createWidget(page, 'dxStepper', {
        selectOnFocus,
        dataSource,
      }, '#stepper');

      const state = selectOnFocus ? 'selected' : 'focused';

      await page.keyboard.press('Tab');

      await testScreenshot(page, `Stepper 1st step selected,selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper valid step ${state},selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper invalid step ${state},selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper disabled step focused,selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper disabled valid step focused,selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper disabled invalid step focused,selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });

      await page.keyboard.press('ArrowRight');
      await testScreenshot(page, `Stepper last step ${state},selectOnFocus=${selectOnFocus}.png`, { element: '#stepper' });
    });
  });

  test('Stepper completed item states', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'stepper');
    await setAttribute(page, DEFAULT_SELECTOR, 'style', 'width: 800px; height: 150px;');

    const dataSource: Item[] = [
      { label: 'Default' },
      { label: 'Valid', isValid: true, optional: true },
      { label: 'Invalid', isValid: false, optional: true },
      { label: 'With Text', text: 'T', optional: true },
    ];

    await createWidget(page, 'dxStepper', {
      selectOnFocus: false,
      dataSource,
      selectedIndex: 3,
    }, '#stepper');

    const stepper = new Stepper(page, DEFAULT_SELECTOR);

    await stepper.getItem(3).click();

    await page.keyboard.press('ArrowLeft');
    await testScreenshot(page, 'Completed invalid step focused.png', { element: '#stepper' });

    await page.keyboard.press('ArrowLeft');
    await testScreenshot(page, 'Completed valid step focused.png', { element: '#stepper' });

    await page.keyboard.press('ArrowLeft');
    await testScreenshot(page, 'Completed step focused.png', { element: '#stepper' });
  });
});
