import type { Properties as ValidatorProperties } from 'devextreme/ui/validator';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CheckBox from '../../../models/checkBox';

const validatorOptions: ValidatorProperties = {
  validationRules: [{
    type: 'required',
    message: 'it is required',
  }],
};

test.describe('CheckBox_ValidationMessage', () => {
  test.describe(() => {
    test.use({ browserSize: [300, 200] });

    (['top', 'right', 'bottom', 'left'] as const).forEach((position) => {
      test(`CheckBox ValidationMessage position is correct (${position})`, async ({ page }) => {
        await createWidget(page, 'dxCheckBox', {
          text: 'Click me!',
          elementAttr: { style: 'margin: 50px 0 0 100px;' },
          validationMessagePosition: position,
        });
        await createWidget(page, 'dxValidator', validatorOptions);

        const checkBox = new CheckBox(page, DEFAULT_SELECTOR);

        await checkBox.element.click();
        await checkBox.element.click();

        await testScreenshot(page, `Checkbox validation message with ${position} position.png`);
      });
    });
  });
});
