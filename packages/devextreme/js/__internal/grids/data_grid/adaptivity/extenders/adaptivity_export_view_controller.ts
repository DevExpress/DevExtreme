import type { ExportController } from '@ts/grids/data_grid/export/export_view_controller';
import type { ModuleType } from '@ts/grids/grid_core/types';

import { HIDDEN_COLUMNS_WIDTH } from '../../../grid_core/adaptivity/const';

export const adaptivityExportViewControllerExtender = (
  Base: ModuleType<ExportController>,
): ModuleType<ExportController> => class AdaptivityExportViewControllerExtender extends Base {
  protected _updateColumnWidth(column, width): void {
    super._updateColumnWidth(
      column,
      column.visibleWidth === HIDDEN_COLUMNS_WIDTH ? column.bestFitWidth : width,
    );
  }
};
