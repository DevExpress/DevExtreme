import type { DataGridPredefinedToolbarItem } from '@js/ui/data_grid';
import gridCore from '@ts/grids/data_grid/core';
import { HeaderPanel, headerPanelModule } from '@ts/grids/grid_core/header_panel/header_panel';

import { PREDEFINED_TOOLBAR_ITEM_ORDER } from './const';

export class DataGridHeaderPanel extends HeaderPanel {
  protected getPredefinedToolbarItemOrder(): readonly DataGridPredefinedToolbarItem[] {
    return PREDEFINED_TOOLBAR_ITEM_ORDER;
  }
}

gridCore.registerModule('headerPanel', {
  views: {
    headerPanel: DataGridHeaderPanel,
  },
  extenders: headerPanelModule.extenders,
});
