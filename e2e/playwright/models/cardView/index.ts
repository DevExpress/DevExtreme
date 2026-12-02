import type { Locator } from '@playwright/test';
import type { WidgetName } from '../types';
import { expectClass } from '../internal/classMatcher';
import ContextMenu from '../contextMenu';
import GridCore, { CLASS as CLASS_BASE } from '../gridCore';
import List from '../list';
import Popup from '../popup';
import TreeView from '../treeView';
import Card from './card';
import HeaderPanel from './headerPanel';
import Toolbar from './toolbar';

export const CLASS = {
  ...CLASS_BASE,
  headers: 'headers',
  headerContainer: 'header-container',
  headerFilterMenu: 'dx-header-filter-menu',
  card: 'card',
  container: 'container',
  contextMenu: 'dx-context-menu',
  toolbar: 'dx-toolbar',
  list: 'dx-list',
  treeView: 'dx-treeview',
  content: 'content',
  selectCheckBoxesHidden: 'select-checkboxes-hidden',
  editingPopup: 'dx-popup-normal',
};

export default class CardView extends GridCore {
  name: WidgetName = 'dxCardView';

  compatibilityName: WidgetName = 'dxDataGrid';

  public getCards(): Locator {
    return this.element.locator(`.${this.addWidgetPrefix(CLASS.card)}`);
  }

  public getCard(nth = 0): Card {
    return new Card(this.getCards().nth(nth), this.getName());
  }

  public getHeaderPanel(): HeaderPanel {
    return new HeaderPanel(
      this.element.locator(`.${this.addWidgetPrefix(CLASS.headers)}`),
      this.getName(),
    );
  }

  // The menu renders its items into an overlay in the body, which carries the card view's container
  // class ("dx-cardview-container", not "dx-cardview").
  public getContextMenu(): ContextMenu {
    return new ContextMenu(
      this.page,
      this.body.locator(`.${CLASS.contextMenu}.${this.addWidgetPrefix(CLASS.container)}`),
    );
  }

  public getHeaderFilterPopup(): Popup {
    return new Popup(this.page, this.element.locator(`.${CLASS.headerFilterMenu}`));
  }

  public getHeaderFilterList(): List {
    return new List(
      this.page,
      this.getHeaderFilterPopup().getWrapper().locator(`.${CLASS.list}`),
    );
  }

  // A date column's header filter shows its values in a tree view instead of a list.
  public getHeaderFilterTreeView(): TreeView {
    return new TreeView(
      this.page,
      this.getHeaderFilterPopup().getWrapper().locator(`.${CLASS.treeView}`),
    );
  }

  public getToolbar(): Toolbar {
    return new Toolbar(
      this.element.locator(`.${this.addWidgetPrefix(CLASS.headerContainer)} .${CLASS.toolbar}`),
    );
  }

  public expectCheckBoxesHidden(present = true): Promise<void> {
    return expectClass(
      this.element.locator(`.${this.addWidgetPrefix(CLASS.content)}`),
      this.addWidgetPrefix(CLASS.selectCheckBoxesHidden),
      present,
    );
  }

  public getSelectedCardKeys(): Promise<unknown[]> {
    return this.invoke('getSelectedCardKeys');
  }

  public async apiPageIndex(pageIndex: number): Promise<void> {
    await this.invoke('pageIndex', pageIndex);
  }

  public getEditingPopup(): Locator {
    return this.page.locator(`.${CLASS.editingPopup}`);
  }
}
