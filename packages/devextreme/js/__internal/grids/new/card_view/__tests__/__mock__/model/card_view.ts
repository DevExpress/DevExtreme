import $ from '@js/core/renderer';
import type CardView from '@js/ui/card_view';
import { GridCoreModel } from '@ts/grids/grid_core/__tests__/__mock__/model/grid_core';
import { ToolbarButtonModel } from '@ts/grids/grid_core/__tests__/__mock__/model/toolbar_button';
import { TextBoxModel } from '@ts/ui/__tests__/__mock__/model/textbox';

import { CardModel } from './card';
import { HeaderPanelModel } from './header_panel';

const CLASSES = {
  card: 'dx-cardview-card',
  noDataMessage: 'dx-gridcore-nodata-text',
  searchBox: 'dx-searchbox',
  button: 'dx-button',
  addIcon: 'dx-icon-add',
};

export class CardViewModel extends GridCoreModel<CardView> {
  protected NAME = 'dxCardView';

  protected getFilterPanelPrefix(): string {
    return 'datagrid';
  }

  public getInstance(): CardView {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ($(this.root) as any).dxCardView('instance') as CardView;
  }

  private getCards(): NodeListOf<HTMLElement> {
    return this.root.querySelectorAll(`.${CLASSES.card}`);
  }

  public getCard(cardIndex: number): CardModel {
    return new CardModel(this.getCards()[cardIndex]);
  }

  public getNoDataElement(): HTMLElement {
    return this.root.querySelector(`.${CLASSES.noDataMessage}`) as HTMLElement;
  }

  public getHeaderPanel(): HeaderPanelModel {
    return new HeaderPanelModel(this.root);
  }

  public getAddCardButton(): ToolbarButtonModel {
    const icon = this.root.querySelector(`.${CLASSES.addIcon}`);

    return new ToolbarButtonModel(icon?.closest<HTMLElement>(`.${CLASSES.button}`) ?? null);
  }

  public getSearchEditor(): TextBoxModel {
    const element = this.root.querySelector<HTMLElement>(`.${CLASSES.searchBox}`) as HTMLElement;
    return new TextBoxModel(element);
  }
}
