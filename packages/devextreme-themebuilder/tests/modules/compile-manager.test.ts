import path from 'path';
import { metadata } from '../data/metadata';
import noModificationsResult from '../data/compilation-results/no-changes-css';
import noModificationsMeta from '../data/compilation-results/no-changes-meta';

import CompileManager from '../../src/modules/compile-manager';

const dataPath = path.join(path.resolve(), 'tests', 'data');

jest.mock('../../src/modules/bundle-resolver', () => ({
  __esModule: true,
  default: (theme: string): BundleResolver<'async'> => ({
    file: path.join(
      dataPath,
      'scss',
      'bundles',
      theme === 'material'
        ? 'dx.material.blue.light.scss'
        : 'dx.light.scss',
    ),
    options: {
      loadPaths: [path.join(dataPath, 'scss', 'widgets', 'generic')],
    },
  }),
}));

jest.mock('../../src/data/metadata/dx-theme-builder-metadata', () => ({
  __esModule: true,
  metadata,
}));

jest.mock('../../src/modules/post-compiler', () => ({
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
  ...jest.requireActual('../../src/modules/post-compiler') as Record<string, unknown>,
  addInfoHeader: (css: string): string => css,
}));

describe('Compile manager - integration test on test sass', () => {
  test('compile test bundle without swatch', () => {
    const manager = new CompileManager();
    return manager.compile({}).then((result) => {
      expect(result.css).toBe(noModificationsResult);
      expect(result.compiledMetadata).toEqual(noModificationsMeta);
    });
  });

  test('compile test bundle with swatch', () => {
    const manager = new CompileManager();
    return manager.compile({
      makeSwatch: true,
      outColorScheme: 'test-theme',
    }).then((result) => {
      expect(result.css).toBe(`.dx-swatch-test-theme .dx-accordion {
  font-family: -apple-system,BlinkMacSystemFont,"avenir next",avenir,"segoe ui","helvetica neue","adwaita sans",cantarell,ubuntu,roboto,noto,helvetica,arial,sans-serif;
  color: #337ab7;
  background-image: url(icons/icons.woff2);
}
.dx-swatch-test-theme .dx-accordion .from-base {
  background-color: transparent;
  color: #337ab7;
}`);
      expect(result.compiledMetadata).toEqual(noModificationsMeta);
    });
  });

  test('compile test bundle with assetsBasePath', () => {
    const manager = new CompileManager();
    return manager.compile({
      assetsBasePath: 'base-path',
    }).then((result) => {
      expect(result.css).toBe(`.dx-accordion {
  font-family: -apple-system,BlinkMacSystemFont,"avenir next",avenir,"segoe ui","helvetica neue","adwaita sans",cantarell,ubuntu,roboto,noto,helvetica,arial,sans-serif;
  color: #337ab7;
  background-image: url(base-path/icons/icons.woff2);
}
.dx-accordion .from-base {
  background-color: transparent;
  color: #337ab7;
}`);
      expect(result.compiledMetadata).toEqual(noModificationsMeta);
    });
  });

  test('compile test bundle with widgets option', () => {
    const manager = new CompileManager();
    return manager.compile({
      widgets: ['datebox'],
    }).then((result) => {
      expect(result.css).toBe('');
      expect(result.compiledMetadata).toEqual({
        '$base-font-family': '-apple-system, BlinkMacSystemFont, "avenir next", avenir, "segoe ui", "helvetica neue", "adwaita sans", cantarell, ubuntu, roboto, noto, helvetica, arial, sans-serif',
        '$base-accent': '#337ab7',
        '$float-channel-color': '#2d6da3',
      });
    });
  });

  test('compile test bundle with noClean option', () => {
    const manager = new CompileManager();
    return manager.compile({
      noClean: true,
    }).then((result) => {
      expect(result.css).toBe(`.dx-accordion {
  font-family: -apple-system, BlinkMacSystemFont, "avenir next", avenir, "segoe ui", "helvetica neue", "adwaita sans", cantarell, ubuntu, roboto, noto, helvetica, arial, sans-serif;
  color: #337ab7;
  background-image: url(icons/icons.woff2);
}
.dx-accordion .from-base {
  background-color: transparent;
  color: #337ab7;
}`);
      expect(result.compiledMetadata).toEqual(noModificationsMeta);
    });
  });

  test('compile test bundle with error', () => {
    const manager = new CompileManager();
    return expect(manager.compile({
      makeSwatch: true,
      outColorScheme: 'error for sass compiler :)',
    })).rejects.toThrow(Error);
  });

  test('compile test bundle with Bootstrap 6 variables', () => {
    const manager = new CompileManager();
    return manager.compile({
      isBootstrap: true,
      bootstrapVersion: 6,
      data: ':root { --primary-base: #123456; }',
    }).then((result) => {
      expect(result.compiledMetadata['$base-accent']).toBe('#123456');
    });
  });

  test('compile test bundle with a Bootstrap import error', () => {
    const manager = new CompileManager();
    return expect(manager.compile({
      isBootstrap: true,
      bootstrapVersion: 7,
      data: '',
    })).rejects.toThrow('Bootstrap 7 is not installed');
  });

  test('compile test bundle with removeExternalResources option', () => {
    const manager = new CompileManager();
    return manager.compile({
      themeName: 'material',
      removeExternalResources: true,
    }).then((result) => {
      expect(result.css).toBe('');
      expect(result.compiledMetadata).toEqual({});
    });
  });
});
