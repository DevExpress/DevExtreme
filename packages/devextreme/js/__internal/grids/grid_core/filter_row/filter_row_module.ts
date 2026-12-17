import messageLocalization from '@js/common/core/localization/message';

import { filterRowColumnHeadersViewExtender } from './extenders/filter_row_column_headers_view';
import { filterRowColumnsResizerViewControllerExtender } from './extenders/filter_row_column_resizer_view_controller';
import { filterRowEditingViewControllerExtender } from './extenders/filter_row_editing_view_controller';
import { ApplyFilterViewController } from './filter_row';
import type { FilterRowOptions } from './types';

export const filterRowModule = {
  defaultOptions(): { syncLookupFilterValues: boolean; filterRow: FilterRowOptions } {
    return {
      syncLookupFilterValues: true,
      filterRow: {
        visible: false,
        showOperationChooser: true,
        showAllText: messageLocalization.format('dxDataGrid-filterRowShowAllText'),
        resetOperationText: messageLocalization.format('dxDataGrid-filterRowResetOperationText'),
        applyFilter: 'auto',
        applyFilterText: messageLocalization.format('dxDataGrid-applyFilterText'),
        operationDescriptions: {
          equal: messageLocalization.format('dxDataGrid-filterRowOperationEquals'),
          notEqual: messageLocalization.format('dxDataGrid-filterRowOperationNotEquals'),
          lessThan: messageLocalization.format('dxDataGrid-filterRowOperationLess'),
          lessThanOrEqual: messageLocalization.format('dxDataGrid-filterRowOperationLessOrEquals'),
          greaterThan: messageLocalization.format('dxDataGrid-filterRowOperationGreater'),
          greaterThanOrEqual: messageLocalization.format('dxDataGrid-filterRowOperationGreaterOrEquals'),
          startsWith: messageLocalization.format('dxDataGrid-filterRowOperationStartsWith'),
          contains: messageLocalization.format('dxDataGrid-filterRowOperationContains'),
          notContains: messageLocalization.format('dxDataGrid-filterRowOperationNotContains'),

          endsWith: messageLocalization.format('dxDataGrid-filterRowOperationEndsWith'),
          between: messageLocalization.format('dxDataGrid-filterRowOperationBetween'),
          isBlank: messageLocalization.format('dxFilterBuilder-filterOperationIsBlank'),
          isNotBlank: messageLocalization.format('dxFilterBuilder-filterOperationIsNotBlank'),
        },
        betweenStartText: messageLocalization.format('dxDataGrid-filterRowOperationBetweenStartText'),
        betweenEndText: messageLocalization.format('dxDataGrid-filterRowOperationBetweenEndText'),
      },
    };
  },
  controllers: {
    applyFilter: ApplyFilterViewController,
  },
  extenders: {
    controllers: {
      columnsResizer: filterRowColumnsResizerViewControllerExtender,
      editing: filterRowEditingViewControllerExtender,
    },
    views: {
      columnHeadersView: filterRowColumnHeadersViewExtender,
    },
  },
};
