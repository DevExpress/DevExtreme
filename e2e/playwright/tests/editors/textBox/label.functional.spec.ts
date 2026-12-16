import type { EditorStyle } from 'devextreme/common';
import type { Properties } from 'devextreme/ui/text_box';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import TextBox from '../../../models/textBox';

const stylingModes: EditorStyle[] = ['outlined', 'underlined', 'filled'];

test.describe('TextBox_Label', () => {
  stylingModes.forEach((stylingMode) => {
    const options: Properties = {
      value: 'text',
      label: 'Label text',
      labelMode: 'outside',
      stylingMode,
      width: 500,
    };

    test(`TextBox should not be hovered after hover of outside label, stylingMode=${stylingMode}`, async ({ page }) => {
      await createWidget(page, 'dxTextBox', options);

      const textBox = new TextBox(page, DEFAULT_SELECTOR);

      await textBox.getLabelSpan().hover();
      await textBox.expectHovered(false);
    });

    test(`TextBox should be focused after click on outside label, stylingMode=${stylingMode}`, async ({ page }) => {
      await createWidget(page, 'dxTextBox', options);

      const textBox = new TextBox(page, DEFAULT_SELECTOR);

      await textBox.getLabelSpan().click();
      await textBox.expectFocused();
    });
  });
});
