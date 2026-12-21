import type { RawItemData } from '@ts/grids/grid_core/data_source_adapter/types';
import type { EditingController } from '@ts/grids/grid_core/editing/editing';
import type { ModuleType } from '@ts/grids/grid_core/types';

import type { GroupItem } from '../types';
import { isGroupRow } from '../utils';

export const groupingEditingViewControllerExtender = (
  Base: ModuleType<EditingController>,
): ModuleType<EditingController> => class GroupingEditingViewControllerExtender extends Base {
  protected _isProcessedItem(item: RawItemData | GroupItem): boolean {
    return isGroupRow(item);
  }
};
