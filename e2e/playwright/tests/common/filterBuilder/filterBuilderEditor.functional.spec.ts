import { expect, test } from '../../../fixtures';
import { clickWithOffset } from '../../../helpers/clickUtils';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import DropDownButton from '../../../models/dropDownButton';
import FilterBuilder from '../../../models/filterBuilder';

test.describe('Editing events', () => {
  // T1300811
  test('Editor rendered in DropDownButton dropDownContentTemplate should close after clicking outside', async ({ page }) => {
    await createWidget(page, 'dxDropDownButton', () => ({
      dropDownOptions: {
        width: 400,
        height: 100,
      },
      dropDownContentTemplate() {
        return ($('<div>') as any)
          .attr('id', 'filterBuilder')
          .dxFilterBuilder({
            fields: [{ dataField: 'text' }],
            value: ['text', 'contains', ''],
          });
      },
    }));

    // arrange
    const dropDownButton = new DropDownButton(page, DEFAULT_SELECTOR);

    // act
    await dropDownButton.element.click();

    // arrange
    const filterBuilder = new FilterBuilder(page, '#filterBuilder');

    // assert
    await expect.poll(() => filterBuilder.isReady()).toBe(true);

    const field = filterBuilder.getField(0);
    await expect(field.getValueText()).toHaveText('<enter a value>');

    // act
    await field.getValueText().click();
    await field.getTextBox().input.click();
    await field.getTextBox().input.pressSequentially('test');
    await clickWithOffset(page, await dropDownButton.getPopup(), { offsetX: -10, offsetY: -10 });

    // assert
    await expect(field.getTextBox().element).toHaveCount(0);
    await expect(field.getValueText()).toHaveText('test');
  });
});
