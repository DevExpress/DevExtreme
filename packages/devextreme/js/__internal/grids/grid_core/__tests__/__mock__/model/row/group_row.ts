import { BaseRowModel } from './base_row';

const SELECTORS = {
  expandCell: 'dx-command-expand',
  groupCell: 'dx-group-cell',
};

export class GroupRowModel extends BaseRowModel {
  public getExpandCell(): HTMLElement {
    const row = this.getElement() as HTMLElement;

    return row.querySelector(`.${SELECTORS.expandCell}`) as HTMLElement;
  }

  public getGroupCell(): HTMLElement {
    const row = this.getElement() as HTMLElement;

    return row.querySelector(`.${SELECTORS.groupCell}`) as HTMLElement;
  }

  public getCells(): NodeListOf<HTMLElement> {
    const row = this.getElement() as HTMLElement;

    return row.querySelectorAll('td');
  }
}
