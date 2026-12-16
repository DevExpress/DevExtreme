import { extend } from '@js/core/utils/extend';
import * as GridCore from '@ts/grids/new/grid_core/options';
import type { ResolvedLocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';
import { resolveLocalizedOptions } from '@ts/grids/new/grid_core/utils/localized_options/index';

import * as ContentView from './content_view/index';
import type * as ContextMenu from './context_menu/index';
import * as HeaderPanel from './header_panel/index';

/**
 * @interface
 */
export type Options = & GridCore.Options
  & ContentView.Options
  & HeaderPanel.Options
  & ContextMenu.Options;

export const defaultOptions = {
  ...GridCore.defaultOptions,
  ...ContentView.defaultOptions,
  ...HeaderPanel.defaultOptions,
} satisfies Options;

export const localizedOptions = {
  ...GridCore.localizedOptions,
} satisfies Options;

export type DefaultOptions = typeof defaultOptions
  & ResolvedLocalizedOptions<typeof localizedOptions>;

export const getDefaultOptions = (): DefaultOptions => extend(
  true,
  {},
  defaultOptions,
  resolveLocalizedOptions(localizedOptions),
);
