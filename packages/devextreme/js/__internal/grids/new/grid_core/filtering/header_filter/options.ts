import type { LocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';

import type { HeaderFilterRootOptions } from './types';

export interface Options {
  // general header filter options.
  headerFilter?: HeaderFilterRootOptions;
}

export const defaultOptions: Options = {
  headerFilter: {
    visible: false,
    width: 252,
    height: 325,
    allowSelectAll: true,
    search: {
      enabled: false,
      timeout: 500,
      mode: 'contains',
      editorOptions: {},
    },
  },
};

export const localizedOptions = {
  headerFilter: {
    texts: {
      emptyValue: 'dxDataGrid-headerFilterEmptyValue',
      ok: 'dxDataGrid-headerFilterOK',
      cancel: 'dxDataGrid-headerFilterCancel',
    },
  },
} as const satisfies Options & LocalizedOptions;
