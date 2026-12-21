import Button from '../button';
import GridElement from '../gridCore/element';
import TextBox from '../textBox';

export default class Toolbar extends GridElement {
  public getAddButton(): Button {
    return new Button(this.element.page(), this.element.locator('[aria-label=\'Add a card\']'));
  }

  public getSelectAllButton(): Button {
    return new Button(this.element.page(), this.element.locator('[aria-label=\'Select all\']'));
  }

  public getClearSelectionButton(): Button {
    return new Button(this.element.page(), this.element.locator('[aria-label=\'Clear selection\']'));
  }

  public getSearchTextBox(): TextBox {
    return new TextBox(this.element.page(), this.element.locator('.dx-textbox'));
  }
}
