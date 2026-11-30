import TextBox from "../textBox";
import Button from "../button";

const CLASS = {
    textBox: 'dx-textbox',
};

export default class Toolbar {
    element: Selector;

    constructor(selector: Selector) {
        this.element = selector;
    }

    getSearchTextBox(): TextBox {
        return new TextBox(this.element.find(`.${CLASS.textBox}`));
    }

    getAddButton(): Button {
        return new Button(this.element.find('[aria-label=\'add\']'));
    }
}
