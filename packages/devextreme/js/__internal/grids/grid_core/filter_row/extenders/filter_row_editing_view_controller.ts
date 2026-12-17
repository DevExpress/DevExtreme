import type { DeferredObj } from '@js/core/utils/deferred';
import type { EditingController } from '@ts/grids/grid_core/editing/editing';
import type { EditorCellOptions } from '@ts/grids/grid_core/editing/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

import type { FilterRowColumnHeadersView } from '../types';

export const filterRowEditingViewControllerExtender = (
  Base: ModuleType<EditingController>,
): ModuleType<EditingController> => class FilterRowEditingController extends Base {
  private _needUpdateLookupDataSource?: boolean;

  public updateFieldValue(
    options: EditorCellOptions,
    value: unknown,
    text?: string,
    forceUpdateRow?: boolean,
  ): DeferredObj<unknown> {
    if (options.column.lookup) {
      this._needUpdateLookupDataSource = true;
    }

    return super.updateFieldValue(options, value, text, forceUpdateRow);
  }

  protected _afterSaveEditData(
    cancel?: boolean,
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- the base returns void
  ): DeferredObj<unknown> | void {
    if (this._needUpdateLookupDataSource && !cancel) {
      // TODO getView
      const headersView = this.getView('columnHeadersView') as FilterRowColumnHeadersView | undefined;

      headersView?.updateLookupDataSource();
    }
    this._needUpdateLookupDataSource = false;

    return super._afterSaveEditData(cancel);
  }

  protected _afterCancelEditData(rowIndex: number): void {
    this._needUpdateLookupDataSource = false;
    super._afterCancelEditData(rowIndex);
  }
};
