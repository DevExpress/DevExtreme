import { ToolbarItemModel } from './toolbar_item';

const SELECTORS = {
  disabled: 'dx-state-disabled',
};

export class ToolbarButtonModel extends ToolbarItemModel {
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

  public click(): void {
    this.root?.click();
  }
}
