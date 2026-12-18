import type { TreeListPredefinedToolbarItem } from '@js/ui/tree_list';
import { HeaderPanel, headerPanelModule } from '@ts/grids/grid_core/header_panel/header_panel';
import treeListCore from '@ts/grids/tree_list/core';

import { PREDEFINED_TOOLBAR_ITEM_ORDER } from './const';

export class TreeListHeaderPanel extends HeaderPanel {
  protected getPredefinedToolbarItemOrder(): readonly TreeListPredefinedToolbarItem[] {
    return PREDEFINED_TOOLBAR_ITEM_ORDER;
  }
}

treeListCore.registerModule('headerPanel', {
  views: {
    headerPanel: TreeListHeaderPanel,
  },
  extenders: headerPanelModule.extenders,
});
