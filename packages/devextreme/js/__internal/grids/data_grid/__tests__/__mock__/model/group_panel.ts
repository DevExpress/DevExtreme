import { BaseModel } from '@ts/ui/__tests__/__mock__/model/base_model';

type ToolbarLocation = 'before' | 'center' | 'after';

const SELECTORS = {
  hidden: '.dx-hidden, .dx-state-invisible',
  toolbarItem: '.dx-toolbar-item',
  toolbarSection: 'dx-toolbar',
  item: '.dx-group-panel-item',
  emptyText: '.dx-group-panel-message',
};

const CLASSES = {
  locatedInMenuIfNoRoom: 'dx-toolbar-item-auto-hide',
  dragAction: 'dx-datagrid-drag-action',
};

const LOCATIONS: ToolbarLocation[] = ['before', 'center', 'after'];

export class GroupPanelModel extends BaseModel<HTMLElement | null> {
  public isShown(): boolean {
    return this.root !== null && this.root.closest(SELECTORS.hidden) === null;
  }

  public getLocation(): ToolbarLocation | undefined {
    return LOCATIONS.find(
      (location) => this.root?.closest(`.${SELECTORS.toolbarSection}-${location}`),
    );
  }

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
