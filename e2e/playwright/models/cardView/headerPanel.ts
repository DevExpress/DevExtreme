import type { Locator } from '@playwright/test';
import GridModule from '../gridCore/module';
import { textMatcher } from '../internal/textMatcher';
import HeaderItem from './headerItem';

const CLASS = {
  headerItem: 'header-item',
  link: 'link',
};

export default class HeaderPanel extends GridModule {
  public getHeaderItem(idx = 0): HeaderItem {
    const itemSelector = `.${this.addWidgetPrefix(CLASS.headerItem)}`;

    return new HeaderItem(this.element.locator(itemSelector).nth(idx));
  }

  public getHeaderItemByText(text: string): HeaderItem {
    const itemSelector = `.${this.addWidgetPrefix(CLASS.headerItem)}`;

    return new HeaderItem(
      this.element.locator(itemSelector).filter({ hasText: textMatcher(text) }),
    );
  }

  public getHeaderItemsCount(): Promise<number> {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.headerItem)}`).count();
  }

  public getColumnChooserLink(): Locator {
    return this.element.locator(`.dx-${CLASS.link}`);
  }
}
