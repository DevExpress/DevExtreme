import type { Callback } from '@js/core/utils/callbacks';
import type { EditingController } from '@ts/grids/grid_core/editing/editing';
import type { ModuleType } from '@ts/grids/grid_core/types';

export const exportEditingViewControllerExtender = (
  Base: ModuleType<EditingController>,
): ModuleType<EditingController> => class ExportEditingViewControllerExtender extends Base {
  public editingButtonsUpdated!: Callback;

  protected callbackNames(): string[] {
    const callbackList = super.callbackNames() ?? [];
    return [...callbackList, 'editingButtonsUpdated'];
  }

  protected _updateEditButtons(): void {
    super._updateEditButtons();

    this.editingButtonsUpdated.fire();
  }
};
