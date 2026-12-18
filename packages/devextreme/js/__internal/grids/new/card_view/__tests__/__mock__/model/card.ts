import { ToolbarButtonModel } from '@ts/grids/grid_core/__tests__/__mock__/model/toolbar_button';

const SELECTORS = {
  fieldValue: 'dx-cardview-field-value',
  fieldCaption: 'dx-cardview-field-caption',
  cardHeader: 'dx-cardview-card-header',
  button: 'dx-button',
  editIcon: 'dx-icon-edit',
  deleteIcon: 'dx-icon-trash',
};

export class CardModel {
  constructor(private readonly element: HTMLElement) {}

  private getHeaderButton(iconClass: string): ToolbarButtonModel {
    const icon = this.element.querySelector(`.${SELECTORS.cardHeader} .${iconClass}`);

    return new ToolbarButtonModel(icon?.closest<HTMLElement>(`.${SELECTORS.button}`) ?? null);
  }

  public getEditButton(): ToolbarButtonModel {
    return this.getHeaderButton(SELECTORS.editIcon);
  }

  public getDeleteButton(): ToolbarButtonModel {
    return this.getHeaderButton(SELECTORS.deleteIcon);
  }

  public getFieldValues(): NodeListOf<HTMLElement> {
    return this.element.querySelectorAll(`.${SELECTORS.fieldValue}`);
  }

  public getFieldValue(index: number): string | null {
    const fieldValues = this.getFieldValues();
    return fieldValues[index]?.textContent?.trim() ?? null;
  }

  public getElement(): HTMLElement {
    return this.element;
  }
}
