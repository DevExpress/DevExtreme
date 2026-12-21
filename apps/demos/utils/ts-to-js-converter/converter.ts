/* eslint-disable import/no-extraneous-dependencies */
import cps from 'child_process';
import path from 'path';
import fs from 'fs';
import { glob } from 'glob';
// @ts-ignore
import { readFile, writeFile } from 'fs/promises';
import { copy, emptyDir, remove } from 'fs-extra';
import { promisify } from 'util';
import _ from 'lodash';
import os from 'os';
import ts from 'typescript';

import {
  Conversion,
  Logger,
  PathResolver,
  PathResolvers,
} from './types';

let platformGlob = glob;
const makePathArrayPosix = (pathArray) => pathArray.map(
  (pathElem) => pathElem.split(path.sep).join(path.posix.sep),
);

function isWindows() {
  return os.platform() === 'win32';
}

const exec = promisify(cps.exec);

const bundleAssets = [
  'static/**/*',
  './**/*.md',
  './**/*.vue',
  './**/*.css',
  './**/*.html',
];

const redundantAssets = ['types.js'];

const quoteShellArg = (value: string) => `"${value.replace(/(["\\$`])/g, '\\$1')}"`;

const toPosixPath = (value: string) => value.split(path.sep).join(path.posix.sep);

export function splitArrayIntoSubarrays<T>(array: T[], subarrayLength: number): T[][] {
  const result: T[][] = [];

  for (let i = 0; i < array.length; i += subarrayLength) {
    result.push(array.slice(i, i + subarrayLength));
  }

  return result;
}

const makeConfig = (
  rootDir: string,
  outDir: string,
  include: string[],
  exclude: string[],
) => ({
  include: makePathArrayPosix(include),
  exclude: makePathArrayPosix(exclude),
  compilerOptions: {
    outDir,
    rootDir,
    module: 'ES2015',
    moduleResolution: 'node',
    ignoreDeprecations: '6.0',
    esModuleInterop: true,
    sourceMap: false,
    jsx: 'react-native',
    allowJs: true,
    target: 'ES2020',
    lib: ['ES2023', 'dom'],
    types: ['node', 'jest'],
    noEmit: false,
    skipLibCheck: true,
    allowSyntheticDefaultImports: true,
    resolveJsonModule: true,
    preserveSymlinks: true,
  },
});

const pipeSource = async (
  resolve: PathResolvers,
  assets: string[],
  processor: (source: string, target: string) => Promise<void>,
): Promise<void> => {
  await Promise.all(assets.map(async (asset) => {
    const files = await platformGlob(resolve.source(asset));
    await Promise.all(files.map(async (file) => {
      await processor(
        resolve.source(file),
        resolve.out(`.${file.substring(resolve.source('./').length)}`),
      );
    }));
  }));
};

const diagnosticsFormatHost: ts.FormatDiagnosticsHost = {
  getCanonicalFileName: (fileName) => fileName,
  getCurrentDirectory: ts.sys.getCurrentDirectory,
  getNewLine: () => ts.sys.newLine,
};

// Compiles all demos in one program. Returns the conversions that have compile errors.
export const compileConversions = (
  conversions: Conversion[],
  demosRootDir: string,
  log: Logger,
): Set<Conversion> => {
  log.debug('compiling sources');

  // The program emits into this directory, and the writeFile callback redirects every file
  // to the JS folder of its demo, so the directory is never created.
  const emitDir = path.join(demosRootDir, '_ts-to-js-emit');
  const antiForgeryTypes = path.join(demosRootDir, 'shared/anti-forgery/index.d.ts');
  const extraIncludes = fs.existsSync(antiForgeryTypes) ? [antiForgeryTypes] : [];

  const config = ts.parseJsonConfigFileContent(
    makeConfig(
      demosRootDir,
      emitDir,
      [...conversions.map(({ temp }) => path.join(temp, '**/*')), ...extraIncludes],
      conversions.flatMap(({ temp }) => [
        path.join(temp, 'test/e2e*'),
        path.join(temp, 'jest.config.ts'),
      ]),
    ),
    ts.sys,
    demosRootDir,
  );
  const program = ts.createProgram(config.fileNames, config.options);

  const conversionsByTemp = new Map(
    conversions.map((conversion) => [path.resolve(conversion.temp), conversion]),
  );
  const findConversion = (fileName: string): Conversion | undefined => {
    for (let dir = path.dirname(path.resolve(fileName)); dir !== path.dirname(dir); dir = path.dirname(dir)) {
      const conversion = conversionsByTemp.get(dir);
      if (conversion) {
        return conversion;
      }
    }
    return undefined;
  };

  const emitResult = program.emit(undefined, (fileName, text, writeByteOrderMark, onError) => {
    const compiledFile = path.resolve(demosRootDir, path.relative(emitDir, fileName));
    const conversion = findConversion(compiledFile);

    if (!conversion) {
      onError?.(`${compiledFile} is outside the converted demos`);
      return;
    }

    const target = path.join(conversion.out, path.relative(conversion.temp, compiledFile));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    ts.sys.writeFile(target, text, writeByteOrderMark);
  });

  const diagnostics = [
    ...config.errors,
    ...ts.getPreEmitDiagnostics(program),
    ...emitResult.diagnostics,
  ];

  if (diagnostics.length > 0) {
    console.error(ts.formatDiagnostics(diagnostics, diagnosticsFormatHost));
  }

  const failed = new Set<Conversion>();
  diagnostics.forEach(({ file }) => {
    const conversion = file && findConversion(file.fileName);
    (conversion ? [conversion] : conversions).forEach((item) => failed.add(item));
  });
  return failed;
};

const copyAssets = async (resolve: PathResolvers, log: Logger) => {
  log.debug('copying assets:');
  await pipeSource(resolve, bundleAssets, async (source, target) => {
    log.debug(`${source} -> ${target}`);
    await copy(source, target);
  });
};

const copyEverything = async (resolve: PathResolvers, log: Logger) => {
  log.debug('copying everything:');
  await pipeSource(resolve, ['*.*'], async (source, target) => {
    log.debug(`${source} -> ${target}`);
    await copy(source, target);
  });
};

const strip = async (resolve: PathResolvers, log: Logger) => {
  log.debug('stripping JS example');

  await Promise.all(redundantAssets.map(async (asset) => {
    const files = await platformGlob(resolve.out(asset));
    await Promise.all(files.map(async (file) => {
      log.debug(`! ${file}`);
      await remove(file);
    }));
  }));
};

// eslint-disable-next-line require-await
const replaceInFiles = async (filenamePatterns: string[], replacementCallback: (string) => string, resolvePath: (string) => string, log: Logger) => (
  Promise.all(
    filenamePatterns.map(async (pattern) => {
      const files = await platformGlob(resolvePath(pattern));
      log.debug(files.join('\r\n'));
      return Promise.all(
        files.map(async (file) => {
          log.debug(`patching ${file}`);
          const fileContents = replacementCallback(
            (await readFile(file)).toString(),
          );
          return writeFile(file, fileContents);
        }),
      );
    }),
  )
);

const temporaryImportFixMark = '\'; /* temporary import fix */';

const patchImportsPreCompile = async (resolve: PathResolvers, log: Logger) => {
  const filenamePatterns = ['./*.ts', './*.tsx'];

  const replaceFileExtensions = (input) => input
    .replace(/(\.tsx?';)/g, temporaryImportFixMark);

  await replaceInFiles(filenamePatterns, replaceFileExtensions, resolve.source, log);
  log.debug('imports patching done');
};

const patchImports = async (resolve: PathResolvers, log: Logger) => {
  const filenamePatterns = ['./*.jsx', './*.js', './*.html'];

  const replaceFileExtensions = (input) => input
    .replace(/(\.tsx?)/g, '.js')
    .replaceAll(temporaryImportFixMark, '.js\';');

  await replaceInFiles(filenamePatterns, replaceFileExtensions, resolve.out, log);
  log.debug('imports patching done');
};

const PRETTIFY_CHUNK_SIZE = 50;

const formatOutputs = async (
  outDirs: string[],
  demosRootDir: string,
  prettierCwd: string,
  prettierConfig: string,
  eslintConfig: string,
) => {
  // index.html is excluded — it's generated by the demo builder, not authored here.
  const prettierPatterns = outDirs
    .map((outDir) => quoteShellArg(`${path.resolve(outDir)}${path.sep}*.{js,jsx}`))
    .join(' ');
  const eslintPatterns = outDirs
    .map((outDir) => quoteShellArg(
      toPosixPath(path.relative(demosRootDir, outDir)),
    ))
    .join(' ');

  const prettierCommand = [
    'prettier',
    '--write',
    prettierPatterns,
    '--config',
    prettierConfig,
    '--single-attribute-per-line',
    '--print-width 100',
  ].join(' ');
  const eslintCommand = [
    'eslint',
    '--fix',
    eslintPatterns,
    '--config',
    eslintConfig,
  ].join(' ');

  await exec(prettierCommand, { cwd: prettierCwd });
  await exec(eslintCommand, { cwd: demosRootDir });
};

export const prettifyOutputs = async (
  outDirs: string[],
  demosRootDir: string,
  log: Logger,
) => {
  const uniqueOutDirs = [...new Set(outDirs)];

  if (uniqueOutDirs.length === 0) {
    return;
  }

  log.debug('running Prettier');

  const prettierConfig = quoteShellArg(path.join(demosRootDir, '.prettierrc.json'));
  const eslintConfig = quoteShellArg(path.join(demosRootDir, 'eslint.config.mjs'));

  const prettierCwd = uniqueOutDirs[0];

  for (const chunk of splitArrayIntoSubarrays(uniqueOutDirs, PRETTIFY_CHUNK_SIZE)) {
    await formatOutputs(chunk, demosRootDir, prettierCwd, prettierConfig, eslintConfig);
  }
};

const hasTypescriptFiles = async (resolve: PathResolver) => {
  const filenamePatterns = ['./*.ts', './*.tsx'];
  // @ts-ignore
  const files = (await Promise.all(filenamePatterns.map((pattern) => platformGlob(resolve(pattern))))).flat(1);
  return files.length > 0;
};

const getResolvers = ({ temp, out }: Conversion): PathResolvers => ({
  source: _.partial(path.resolve, temp),
  out: _.partial(path.resolve, out),
});

export const removeTempDir = async ({ temp }: Conversion, log: Logger) => {
  log.debug(`removing temp directory: ${temp}`);
  await remove(temp);
};

// Copies the demo sources to a temporary directory for compileConversions.
// Returns null if the demo has no TypeScript files.
export const prepareConversion = async (
  sourceDir: string,
  outDir: string,
  log: Logger,
): Promise<Conversion | null> => {
  log.debug('TS to JS example converter starting');
  log.debug(`sourceDir: ${sourceDir}`);
  log.debug(`outDir: ${outDir}`);

  if (isWindows()) {
    platformGlob = _.partial(glob, _, { windowsPathsNoEscape: true }) as any;
  }

  const sourceDirResolver = _.partial(path.resolve, sourceDir);

  if (!await hasTypescriptFiles(sourceDirResolver)) {
    log.info(`No TypeScript files found in ${sourceDir}. Skipping...`);
    return null;
  }

  const conversion: Conversion = {
    source: sourceDir,
    out: outDir,
    temp: path.join(sourceDir, '../_temp'),
  };
  const resolve = getResolvers(conversion);

  log.debug(`touching ${outDir}`);
  await emptyDir(outDir);
  log.debug(`touching ${conversion.temp}`);
  await emptyDir(conversion.temp);

  try {
    await copyEverything({ source: sourceDirResolver, out: resolve.source }, log);
    await patchImportsPreCompile(resolve, log);
  } catch (error) {
    await removeTempDir(conversion, log);
    throw error;
  }

  return conversion;
};

export const completeConversion = async (conversion: Conversion, log: Logger) => {
  const resolve = getResolvers(conversion);

  await copyAssets(resolve, log);
  await patchImports(resolve, log);
  await strip(resolve, log);
};
