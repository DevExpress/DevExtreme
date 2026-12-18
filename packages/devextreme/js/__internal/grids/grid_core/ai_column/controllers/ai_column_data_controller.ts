import type { ColumnsChanges } from '@ts/grids/grid_core/columns_controller/types';
import type { DataController } from '@ts/grids/grid_core/data_controller/data_controller';
import type { ModuleType } from '@ts/grids/grid_core/types';

import { isAIOptionChangeWithoutRepaint } from '../utils';

export const dataControllerExtender = (
  Base: ModuleType<DataController>,
): ModuleType<DataController> => class AIColumnDataControllerExtender extends Base {
  protected shouldUpdateItemsAfterColumnsChange(e: ColumnsChanges): boolean {
    return !isAIOptionChangeWithoutRepaint(e) && super.shouldUpdateItemsAfterColumnsChange(e);
  }
};
