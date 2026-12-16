import type { Mode } from '@js/common';
import type { PagerBase } from '@js/ui/pagination';
import type { LocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';

export type PageSize = number | 'all';

export type PageSizes = PageSize[] | Mode;

export type PagerVisible = boolean | Mode;

export interface PagerOptions extends PagerBase {
  allowedPageSizes?: PageSizes;
  visible?: PagerVisible;
}

export interface Options {
  pager?: PagerOptions;
}

export const defaultOptions = {
  pager: {
    visible: 'auto',
    showPageSizeSelector: false,
    allowedPageSizes: 'auto',
  },
} satisfies Options;

export const localizedOptions = {
  pager: {
    label: 'dxPagination-ariaLabel',
  },
} as const satisfies Options & LocalizedOptions;
