import {
  afterEach, describe, expect, it,
} from '@jest/globals';
import { loadMessages, locale } from '@js/localization';

import { resolveLocalizedOptions } from './localized_options';

const testLocale = 'xx';

describe('resolveLocalizedOptions', () => {
  afterEach(() => {
    locale('en');
  });

  it('should format each message key with the current locale', () => {
    loadMessages({
      [testLocale]: {
        'dxDataGrid-noDataText': 'xx - No data',
        'dxDataGrid-sortingAscendingText': 'xx - Sort Ascending',
      },
    });
    locale(testLocale);

    const result = resolveLocalizedOptions({
      noDataText: 'dxDataGrid-noDataText',
      sorting: {
        ascendingText: 'dxDataGrid-sortingAscendingText',
      },
    });

    expect(result).toStrictEqual({
      noDataText: 'xx - No data',
      sorting: {
        ascendingText: 'xx - Sort Ascending',
      },
    });
  });

  it('should not mutate the passed map', () => {
    const localizedOptions = {
      sorting: {
        ascendingText: 'dxDataGrid-sortingAscendingText',
      },
    } as const;

    resolveLocalizedOptions(localizedOptions);

    expect(localizedOptions).toStrictEqual({
      sorting: {
        ascendingText: 'dxDataGrid-sortingAscendingText',
      },
    });
  });
});
