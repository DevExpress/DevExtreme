import type { ColumnsResizerViewController } from '@ts/grids/grid_core/columns_resizing_reordering/columns_resizing_reordering';
import type { PointerEventArgs } from '@ts/grids/grid_core/columns_resizing_reordering/types';
import type { ModuleType } from '@ts/grids/grid_core/types';

import type { FilterRowColumnHeadersView } from '../types';

export const filterRowColumnsResizerViewControllerExtender = (
  Base: ModuleType<ColumnsResizerViewController>,
): ModuleType<ColumnsResizerViewController> => class FilterRowColumnsResizerExtender extends Base {
  protected declare _columnHeadersView: FilterRowColumnHeadersView;

  protected _startResizing(args: PointerEventArgs<ColumnsResizerViewController>): void {
    super._startResizing(args);

    if (this.isResizing()) {
      const overlayInstance = this._columnHeadersView.getFilterRangeOverlayInstance();
      // eslint-disable-next-line @typescript-eslint/no-floating-promises -- fire-and-forget
      overlayInstance?.hide();
    }
  }
};
