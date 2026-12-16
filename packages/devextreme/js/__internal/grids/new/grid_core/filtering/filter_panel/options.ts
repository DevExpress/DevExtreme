import type { FilterPanel } from '@js/common/grids';
import type { Properties as FilterBuilderProperties } from '@js/ui/filter_builder';
import type { Properties as PopupProperties } from '@js/ui/popup';
import type { LocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';

export interface Options {

  filterPanel?: FilterPanel;
  filterBuilder?: FilterBuilderProperties;
  filterBuilderPopup?: PopupProperties;
}

export const defaultOptions = {
  filterBuilder: {},

  filterPanel: {
    visible: false,
    filterEnabled: true,
  },

  filterBuilderPopup: {},
} satisfies Options;

export const localizedOptions = {
  filterBuilder: {
    groupOperationDescriptions: {
      and: 'dxFilterBuilder-and',
      or: 'dxFilterBuilder-or',
      notAnd: 'dxFilterBuilder-notAnd',
      notOr: 'dxFilterBuilder-notOr',
    },
    filterOperationDescriptions: {
      between: 'dxFilterBuilder-filterOperationBetween',
      equal: 'dxFilterBuilder-filterOperationEquals',
      notEqual: 'dxFilterBuilder-filterOperationNotEquals',
      lessThan: 'dxFilterBuilder-filterOperationLess',
      lessThanOrEqual: 'dxFilterBuilder-filterOperationLessOrEquals',
      greaterThan: 'dxFilterBuilder-filterOperationGreater',
      greaterThanOrEqual: 'dxFilterBuilder-filterOperationGreaterOrEquals',
      startsWith: 'dxFilterBuilder-filterOperationStartsWith',
      contains: 'dxFilterBuilder-filterOperationContains',
      notContains: 'dxFilterBuilder-filterOperationNotContains',
      endsWith: 'dxFilterBuilder-filterOperationEndsWith',
      isBlank: 'dxFilterBuilder-filterOperationIsBlank',
      isNotBlank: 'dxFilterBuilder-filterOperationIsNotBlank',
    },
  },

  filterPanel: {
    texts: {
      createFilter: 'dxDataGrid-filterPanelCreateFilter',
      clearFilter: 'dxDataGrid-filterPanelClearFilter',
      filterEnabledHint: 'dxDataGrid-filterPanelFilterEnabledHint',
    },
  },
} as const satisfies Options & LocalizedOptions;
