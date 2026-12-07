import sh from 'shelljs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR } from './common/paths';

const internal = process.argv.includes('--internal');

const DEVEXTREME_ARTIFACTS = path.join(ROOT_DIR, 'packages', 'devextreme', 'artifacts');
const PACKAGE_DIR = path.join(DEVEXTREME_ARTIFACTS, 'npm', internal ? 'devextreme-internal' : 'devextreme');
const DIST_PACKAGE_DIR = path.join(DEVEXTREME_ARTIFACTS, 'npm', internal ? 'devextreme-dist-internal' : 'devextreme-dist');
const ARTIFACTS_BUNDLE = path.join(DEVEXTREME_ARTIFACTS, 'ts', 'dx.all.d.ts');
const PACKAGE_BUNDLE = path.join(PACKAGE_DIR, 'bundles', 'dx.all.d.ts');
const DIST_PACKAGE_BUNDLE = path.join(DIST_PACKAGE_DIR, 'ts', 'dx.all.d.ts');
const NOT_MODULES = '^(?!.*\\.d\\.ts$)|(^|[\\\\/])(bundles|dist)[\\\\/]';
const METADATA_ARTIFACTS = path.join(ROOT_DIR, 'node_modules', 'devextreme-metadata', 'dist');
const COMPILER_OPTIONS = {
  typeRoots: [path.join(ROOT_DIR, 'packages', 'devextreme', 'node_modules', '@types')],
  types: ['jquery'],
};

const dxTools = (args: string[]): void => {
  execFileSync(
    process.execPath,
    [require.resolve('devextreme-internal-tools/cli.js'), 'inject-descriptions', ...args, '--artifacts', METADATA_ARTIFACTS],
    { cwd: ROOT_DIR, stdio: 'inherit' },
  );
};

sh.set('-e');

dxTools([
  '--collapse-tags',
  '--sources', PACKAGE_DIR,
  '--exclude', NOT_MODULES,
  '--compiler-options', JSON.stringify(COMPILER_OPTIONS),
]);
dxTools(['--target-path', ARTIFACTS_BUNDLE]);
dxTools(['--target-path', PACKAGE_BUNDLE]);

sh.cp(ARTIFACTS_BUNDLE, DIST_PACKAGE_BUNDLE);
