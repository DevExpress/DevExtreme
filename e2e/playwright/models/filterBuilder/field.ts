import type { Locator } from '@playwright/test';
import TextBox from '../textBox';

const CLASS = {
  valueText: 'dx-filterbuilder-item-value-text',
  dateBox: 'dx-datebox',
  textBox: 'dx-textbox',
};

export default class Field {
  public readonly element: Locator;

  constructor(element: Locator) {
    this.element = element;
  }

  // The value text of the whole page, not of this field.
  public getValueText(): Locator {
    return this.element.page().locator(`.${CLASS.valueText}`);
  }

  // The date box of the whole page, not of this field.
  public getDateBox(): Locator {
    return this.element.page().locator(`.${CLASS.dateBox}`);
  }

  // The text box of the whole page, not of this field.
  public getTextBox(): TextBox {
    return new TextBox(this.element.page(), `.${CLASS.textBox}`);
  }
}
