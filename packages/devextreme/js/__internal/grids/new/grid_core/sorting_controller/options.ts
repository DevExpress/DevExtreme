import type { SingleMultipleOrNone } from '@js/common';

export interface SortingOptions {
  ascendingText?: string;
  clearText?: string;
  descendingText?: string;
  mode?: SingleMultipleOrNone;
  showSortIndexes?: boolean;
}

export interface Options {
  sorting?: SortingOptions;
}

export const defaultOptions = {
  sorting: {
    mode: 'single',
    showSortIndexes: true,
  },
} satisfies Options;

export const localizedOptions = {
  sorting: {
    ascendingText: 'dxDataGrid-sortingAscendingText',
    descendingText: 'dxDataGrid-sortingDescendingText',
    clearText: 'dxDataGrid-sortingClearText',
  },
} satisfies Options;
