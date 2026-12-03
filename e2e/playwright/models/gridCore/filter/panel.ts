import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import type { WidgetName } from '../../types';
import CheckBox from '../../checkBox';
import GridElement from '../element';
import GridModule from '../module';
import { FilterBuilderPopup } from './builder';

const CLASS = {
  filterPanelCheckbox: 'filter-panel-checkbox',
  filterPanelIcon: 'dx-icon-filter',
  filterPanelText: 'filter-panel-text',
  clearFilter: 'filter-panel-clear-filter',
  popupWrapper: 'dx-popup-wrapper',
  filterBuilder: 'dx-filterbuilder',
};

export default class FilterPanel extends GridModule {
  public readonly body: Locator;

  constructor(element: Locator, widgetName: WidgetName) {
    super(element, widgetName);

    this.body = element.page().locator('body');
  }

  public async expectOpened(present = true): Promise<void> {
    const filterBuilder = this.body.locator(`.${CLASS.popupWrapper} .${CLASS.filterBuilder}`).first();

    await (present ? expect(filterBuilder) : expect(filterBuilder).not).toBeAttached();
  }

  public getFilterEnabledCheckbox(): CheckBox {
    return new CheckBox(
      this.element.page(),
      this.element.locator(`.${this.addWidgetPrefix(CLASS.filterPanelCheckbox)}`),
    );
  }

  public getIconFilter(): GridElement {
    return new GridElement(this.element.locator(`.${CLASS.filterPanelIcon}`));
  }

  public getFilterText(): GridElement {
    return new GridElement(
      this.element.locator(`.${this.addWidgetPrefix(CLASS.filterPanelText)}`),
    );
  }

  public getClearFilterButton(): GridElement {
    return new GridElement(
      this.element.locator(`.${this.addWidgetPrefix(CLASS.clearFilter)}`),
    );
  }

  public getFilterBuilderPopup(): FilterBuilderPopup {
    return new FilterBuilderPopup(this.element.page());
  }

  public async openFilterBuilderPopup(): Promise<FilterBuilderPopup> {
    await this.getIconFilter().element.click();

    return new FilterBuilderPopup(this.element.page());
  }
}
