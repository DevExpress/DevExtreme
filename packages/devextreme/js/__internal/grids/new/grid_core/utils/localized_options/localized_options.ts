import { isString } from '@js/core/utils/type';
import messageLocalization from '@js/localization/message';

import type { LocalizedOptions, ResolvedLocalizedOptions } from './types';

export const resolveLocalizedOptions = <T extends LocalizedOptions>(
  localizedOptions: T,
): ResolvedLocalizedOptions<T> => Object.fromEntries(
  Object.entries(localizedOptions).map(([name, value]) => [
    name,
    isString(value)
      ? messageLocalization.format(value)
      : resolveLocalizedOptions(value),
  ]),
) as ResolvedLocalizedOptions<T>;
