import type { Locator } from '@playwright/test';
import type DataCell from '../dataGrid/data/cell';
import GridFocusableElement from '../gridCore/focusable';

const CLASS = {
  actionContainer: 'dx-treelist-icon-container',
  expandButton: 'dx-treelist-collapsed',
  collapseButton: 'dx-treelist-expanded',
};

export default class ExpandableCell extends GridFocusableElement {
  constructor(cell: DataCell) {
    super(cell.element);
  }

  public getExpandButton(): Locator {
    return this.element.locator(`.${CLASS.actionContainer} .${CLASS.expandButton}`);
  }

  public getCollapseButton(): Locator {
    return this.element.locator(`.${CLASS.actionContainer} .${CLASS.collapseButton}`);
  }
}
