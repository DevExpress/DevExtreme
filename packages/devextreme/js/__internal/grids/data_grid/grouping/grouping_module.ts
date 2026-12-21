import messageLocalization from '@js/common/core/localization/message';
import type { Properties } from '@js/ui/data_grid';
import gridCore from '@ts/grids/data_grid/core';
import dataSourceAdapterProvider from '@ts/grids/data_grid/data_source_adapter';

import { groupingColumnHeadersViewExtender } from './extenders/grouping_column_headers_view';
import { groupingColumnsControllerExtender } from './extenders/grouping_columns_controller';
import { groupingDataControllerExtender } from './extenders/grouping_data_controller';
import { groupingDataSourceAdapterExtender } from './extenders/grouping_data_source_adapter';
import { groupingEditingViewControllerExtender } from './extenders/grouping_editing_view_controller';
import { groupingHeaderPanelViewExtender } from './extenders/grouping_header_panel_view';
import { groupingKeyboardNavigationViewControllerExtender } from './extenders/grouping_keyboard_navigation_view_controller';
import { groupingRowsViewExtender } from './extenders/grouping_rows_view';

dataSourceAdapterProvider.extend(groupingDataSourceAdapterExtender);

gridCore.registerModule('grouping', {
  defaultOptions(): Pick<Properties, 'grouping' | 'groupPanel'> {
    return {
      grouping: {
        autoExpandAll: true,
        allowCollapsing: true,
        contextMenuEnabled: true,
        expandMode: 'buttonClick',
        texts: {
          groupContinuesMessage: messageLocalization.format('dxDataGrid-groupContinuesMessage'),
          groupContinuedMessage: messageLocalization.format('dxDataGrid-groupContinuedMessage'),
          groupByThisColumn: messageLocalization.format('dxDataGrid-groupHeaderText'),
          ungroup: messageLocalization.format('dxDataGrid-ungroupHeaderText'),
          ungroupAll: messageLocalization.format('dxDataGrid-ungroupAllText'),
        },
      },
      groupPanel: {
        visible: false,
        emptyPanelText: messageLocalization.format('dxDataGrid-groupPanelEmptyText'),
        allowColumnDragging: true,
      },
    };
  },
  extenders: {
    controllers: {
      data: groupingDataControllerExtender,
      columns: groupingColumnsControllerExtender,
      editing: groupingEditingViewControllerExtender,
      keyboardNavigation: groupingKeyboardNavigationViewControllerExtender,
    },
    views: {
      headerPanel: groupingHeaderPanelViewExtender,
      rowsView: groupingRowsViewExtender,
      columnHeadersView: groupingColumnHeadersViewExtender,
    },
  },
});
