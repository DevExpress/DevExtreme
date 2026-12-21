import type { ScrollingBase } from '@js/common/grids';
import type { Properties as LoadPanelProps } from '@js/ui/load_panel';
import type { Template } from '@ts/grids/new/grid_core/types';
import type { LocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';

export interface Options {
  scrolling?: Pick<ScrollingBase, 'scrollByContent' | 'scrollByThumb' | 'showScrollbar' | 'useNative'>;

  errorRowEnabled?: boolean;

  loadPanel?: LoadPanelProps;

  noDataText?: string;

  noDataTemplate?: Template<{ text: string }>;
}

export const defaultOptions = {
  errorRowEnabled: true,
} satisfies Options;

export const localizedOptions = {
  noDataText: 'dxDataGrid-noDataText',
} as const satisfies Options & LocalizedOptions;
