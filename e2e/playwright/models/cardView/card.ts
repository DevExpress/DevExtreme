import type { Locator } from '@playwright/test';
import GridModule from '../gridCore/module';
import { expectClass } from '../internal/classMatcher';
import { textMatcher } from '../internal/textMatcher';

export const CLASS = {
  header: 'card-header',
  toolbarItem: 'dx-toolbar-item',
  fieldCaption: 'field-caption',
  fieldValue: 'field-value',
  highlightedState: 'text-part--highlighted',
  toolbarItemContent: 'dx-toolbar-item-content',
  selectCheckbox: 'select-checkbox',
  checkbox: 'dx-checkbox',
  selectCard: 'card-selection',
};

export default class Card extends GridModule {
  public getHeader(): Locator {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.header)}`);
  }

  public getToolbarItem(index: number): Locator {
    return this.getHeader().locator(`.${CLASS.toolbarItem}`).nth(index);
  }

  public getFieldCaptionCell(fieldCaption: string): Locator {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.fieldCaption)}`)
      .filter({ hasText: textMatcher(`${fieldCaption}:`) });
  }

  public getFieldValueCell(fieldCaption: string): Locator {
    return this.getFieldCaptionCell(fieldCaption).locator('xpath=following-sibling::*[1]');
  }

  public getHighlightedTexts(): Locator {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.fieldValue)}__${CLASS.highlightedState}`);
  }

  public getToolbarItemContent(index: number): Locator {
    return this.element.locator(`.${CLASS.toolbarItem}`).nth(index)
      .locator(`:scope > .${CLASS.toolbarItemContent}`);
  }

  public getSelectCheckbox(): Locator {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.selectCheckbox)} .${CLASS.checkbox}`);
  }

  public expectSelected(present = true): Promise<void> {
    return expectClass(this.element, this.addWidgetPrefix(CLASS.selectCard), present);
  }

  public async getCaptions(): Promise<string[]> {
    const captions = await this.element
      .locator(`.${this.addWidgetPrefix(CLASS.fieldCaption)}`)
      .allInnerTexts();

    return captions.map((caption) => caption.replace(/:$/, ''));
  }
}
