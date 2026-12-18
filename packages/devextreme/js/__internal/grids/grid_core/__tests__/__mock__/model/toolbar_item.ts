import { BaseModel } from '@ts/ui/__tests__/__mock__/model/base_model';

type ToolbarLocation = 'before' | 'center' | 'after';

const SELECTORS = {
  hidden: '.dx-hidden, .dx-state-invisible',
  toolbarSection: 'dx-toolbar',
};

const LOCATIONS: ToolbarLocation[] = ['before', 'center', 'after'];

export class ToolbarItemModel extends BaseModel<HTMLElement | null> {
  public isShown(): boolean {
    return this.root !== null && this.root.closest(SELECTORS.hidden) === null;
  }

  public getLocation(): ToolbarLocation | undefined {
    return LOCATIONS.find(
      (location) => this.root?.closest(`.${SELECTORS.toolbarSection}-${location}`),
    );
  }
}
