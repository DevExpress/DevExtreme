import FocusableElement from '../../internal/focusable';

export default class HeadersElement extends FocusableElement {
  widgetName: string;

  constructor(element: Selector, widgetName: string) {
    super(element);
    this.widgetName = widgetName;
  }
}
