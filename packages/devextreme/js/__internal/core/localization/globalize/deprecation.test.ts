import {
  afterEach, describe, expect, it, jest,
} from '@jest/globals';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

interface ErrorsModule {
  default: { log: (...args: unknown[]) => void };
}

const DEPRECATION_WARNING = ['W0000', 'Globalize', '27.1', 'Use Intl instead'];

const GLOBALIZE_SUBMODULES = ['globalize/message', 'globalize/number', 'globalize/date', 'globalize/currency'];

const MODULE_NAMES = ['core', 'message', 'number', 'date', 'currency'];
const NPM_ENTRIES = MODULE_NAMES.map((name) => `@js/localization/globalize/${name}`);
const BUNDLE_ENTRIES = MODULE_NAMES.map((name) => `@js/common/core/localization/globalize/${name}`);

const BUNDLE_TEMPLATES_DIR = join(__dirname, '../../../../../build/bundle-templates');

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

  it('should be logged once when the npm Globalize modules are imported', () => {
    expect(getDeprecationWarnings({ globalizeLoaded: true }, NPM_ENTRIES))
      .toEqual([DEPRECATION_WARNING]);
  });

  it('should not be logged for the modules that the bundles load', () => {
    expect(getDeprecationWarnings({ globalizeLoaded: true }, BUNDLE_ENTRIES))
      .toEqual([]);
  });

  it('should not be logged when Globalize is not loaded', () => {
    expect(getDeprecationWarnings({ globalizeLoaded: false }, NPM_ENTRIES))
      .toEqual([]);
  });

  it('should not be logged by the bundles, which do not load the npm Globalize modules', () => {
    const templates = readdirSync(BUNDLE_TEMPLATES_DIR, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.js'));
    const npmEntryRequire = /require\('(\.\.\/)+localization\/globalize\//;

    expect(templates.length).toBeGreaterThan(0);
    expect(templates.filter((file) => npmEntryRequire.test(
      readFileSync(join(BUNDLE_TEMPLATES_DIR, file), 'utf8'),
    ))).toEqual([]);
  });
});
