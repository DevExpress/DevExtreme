import {
  afterEach, describe, expect, it, jest,
} from '@jest/globals';

interface ErrorsModule {
  default: { log: (...args: unknown[]) => void };
}

const DEPRECATION_WARNING = ['W0000', 'Globalize', '27.1', 'Use Intl instead'];

const GLOBALIZE_SUBMODULES = ['globalize/message', 'globalize/number', 'globalize/date', 'globalize/currency'];

const INTEGRATION_MODULES = [
  '@ts/core/localization/globalize/core',
  '@ts/core/localization/globalize/message',
  '@ts/core/localization/globalize/number',
  '@ts/core/localization/globalize/date',
  '@ts/core/localization/globalize/currency',
];

const getDeprecationWarnings = (
  { globalizeLoaded }: { globalizeLoaded: boolean },
  modulePaths: string[],
): unknown[][] => {
  jest.resetModules();

  const globalize = globalizeLoaded ? jest.requireActual('globalize') : undefined;
  jest.doMock('globalize', () => ({ __esModule: true, default: globalize }));
  GLOBALIZE_SUBMODULES.forEach((name) => {
    jest.doMock(name, () => ({}), { virtual: true });
  });

  const { default: errors } = jest.requireActual<ErrorsModule>('@js/core/errors');
  const logSpy = jest.spyOn(errors, 'log').mockImplementation(() => {});

  modulePaths.forEach((modulePath) => {
    jest.requireActual(modulePath);
  });

  return logSpy.mock.calls.filter(([id]) => id === 'W0000');
};

describe('Globalize deprecation warning', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be logged once when the Globalize integration is active', () => {
    expect(getDeprecationWarnings({ globalizeLoaded: true }, INTEGRATION_MODULES))
      .toEqual([DEPRECATION_WARNING]);
  });

  it('should not be logged when Globalize is not loaded', () => {
    expect(getDeprecationWarnings({ globalizeLoaded: false }, INTEGRATION_MODULES))
      .toEqual([]);
  });
});
