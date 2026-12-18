import { BaseModel } from '@ts/ui/__tests__/__mock__/model/base_model';

type ToolbarLocation = 'before' | 'center' | 'after';

const SELECTORS = {
  hidden: '.dx-hidden, .dx-state-invisible',
  disabled: 'dx-state-disabled',
  toolbarSection: 'dx-toolbar',
};

const LOCATIONS: ToolbarLocation[] = ['before', 'center', 'after'];

export class ToolbarButtonModel extends BaseModel<HTMLElement | null> {
  public isShown(): boolean {
    return this.root !== null && this.root.closest(SELECTORS.hidden) === null;
  }

  public isDisabled(): boolean {
    return !!this.root?.classList.contains(SELECTORS.disabled);
  }

  public isEnabled(): boolean {
    return this.root !== null && !this.isDisabled();
  }

  public hasClass(className: string): boolean {
    return !!this.root?.classList.contains(className);
  }

  public hasIcon(icon: string): boolean {
    return !!this.root?.querySelector(`.dx-icon-${icon}`);
  }

  public getHint(): string | null {
    return this.root?.getAttribute('title') ?? null;
  }

  public getAriaLabel(): string | null {
    return this.root?.getAttribute('aria-label') ?? null;
  }

  public getLocation(): ToolbarLocation | undefined {
    return LOCATIONS.find(
      (location) => this.root?.closest(`.${SELECTORS.toolbarSection}-${location}`),
    );
  }

  public click(): void {
    this.root?.click();
  }
}
