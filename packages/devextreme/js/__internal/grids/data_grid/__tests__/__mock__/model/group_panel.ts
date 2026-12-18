import { ToolbarItemModel } from '@ts/grids/grid_core/__tests__/__mock__/model/toolbar_item';

const SELECTORS = {
  toolbarItem: '.dx-toolbar-item',
  item: '.dx-group-panel-item',
  emptyText: '.dx-group-panel-message',
};

const CLASSES = {
  locatedInMenuIfNoRoom: 'dx-toolbar-item-auto-hide',
  dragAction: 'dx-datagrid-drag-action',
};

export class GroupPanelModel extends ToolbarItemModel {
  public canMoveToMenu(): boolean {
    return !!this.root?.closest(SELECTORS.toolbarItem)?.classList
      .contains(CLASSES.locatedInMenuIfNoRoom);
  }

  public getItems(): HTMLElement[] {
    return Array.from(this.root?.querySelectorAll<HTMLElement>(SELECTORS.item) ?? []);
  }

  public getEmptyText(): string | null {
    return this.root?.querySelector(SELECTORS.emptyText)?.textContent ?? null;
  }

  public areItemsDraggable(): boolean {
    const items = this.getItems();

    return items.length > 0 && items.every((item) => item.classList.contains(CLASSES.dragAction));
  }
}
