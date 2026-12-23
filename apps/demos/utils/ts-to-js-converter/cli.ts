/* eslint-disable import/no-extraneous-dependencies */
import minimist from 'minimist';
import path from 'path';
import { glob } from 'glob';
import { consola } from 'consola';
import fs from 'fs';

import {
  compileConversions,
  completeConversion,
  prepareConversion,
  prettifyOutputs,
  removeTempDir,
  splitArrayIntoSubarrays,
} from './converter';
import { ActionConverterEntry, Conversion } from './types';

const defaultConversionConcurrency = 8;

const logger = {
  warning: consola.warn,
  error: consola.error,
  debug: consola.debug,
  info: consola.info,
  start: consola.start,
  success: consola.success,
};

function findFoldersWithTsxFiles(directory) {
  const foldersWithTsxFiles = [];
  const filesAndFolders = fs.readdirSync(directory);

  for (const item of filesAndFolders) {
    const itemPath = path.join(directory, item);
    const stats = fs.statSync(itemPath);

    if (stats.isDirectory()) {
      const subfolderContainsTsxFiles = findFoldersWithTsxFiles(itemPath);

      if (subfolderContainsTsxFiles.length > 0) {
        foldersWithTsxFiles.push(...subfolderContainsTsxFiles);
      }
    } else if (stats.isFile() && itemPath.endsWith('.tsx')) {
      foldersWithTsxFiles.push(directory);
      break;
    }
  }

  return foldersWithTsxFiles;
}

const getPatterns = () => {
  const CONSTEL = process.env.CONSTEL;
  const userArgs = process.argv.slice(2);

  if (userArgs.length > 0 && userArgs[0] !== 'split') {
    return userArgs;
  }

  if (CONSTEL == null) {
    return ['Demos/**/React'];
  }

  const [current, total] = CONSTEL.split('/').map(Number);

  // When all React TS demos merged, change to just folders
  const convertedDemos = findFoldersWithTsxFiles('Demos');
  const filteredDemos = convertedDemos.filter((_, index) => index % total === current - 1);

  return filteredDemos.map((demoName) => demoName.split(path.sep).join(path.posix.sep));
};

const performConversion = async (patterns, conversionConcurrency) => {
  const args = minimist(patterns);

  const sourceDirs = args._ || [process.cwd()];
  const outDirPostfix = 'Js';

  const entries = (await Promise.all(
    sourceDirs.map(async (sourceDir) => {
      const sources = await glob(sourceDir);
      return sources.map((source) => ({
        source: path.resolve(process.cwd(), source),
        out: path.resolve(
          process.cwd(),
          path.resolve(process.cwd(), source),
          `../${path.basename(source)}${outDirPostfix}`,
        ),
      }));
    }),
  // @ts-ignore
  )).flat(1);

  let failedCount = 0;
  const reportFailure = (source: string) => {
    logger.error(`failed converting ${source}`);
    failedCount += 1;
  };

  const conversions: Conversion[] = [];

  try {
    for (const entryBatch of splitArrayIntoSubarrays<ActionConverterEntry>(
      entries,
      conversionConcurrency,
    )) {
      const prepared = await Promise.all(
        entryBatch.map(async ({ source, out }) => {
          logger.start(`converting ${source}`);
          try {
            return await prepareConversion(source, out, logger);
          } catch {
            reportFailure(source);
            return null;
          }
        }),
      );
      conversions.push(...prepared.filter((conversion): conversion is Conversion => conversion != null));
    }

    const failed = conversions.length > 0
      ? compileConversions(conversions, process.cwd(), logger)
      : new Set<Conversion>();
    const outDirs: (string | null)[] = [];

    for (const conversionBatch of splitArrayIntoSubarrays(conversions, conversionConcurrency)) {
      outDirs.push(...await Promise.all(
        conversionBatch.map(async (conversion) => {
          if (failed.has(conversion)) {
            reportFailure(conversion.source);
            return null;
          }
          try {
            await completeConversion(conversion, logger);
            logger.success(`${conversion.source} complete`);
            return conversion.out;
          } catch {
            reportFailure(conversion.source);
            return null;
          }
        }),
      ));
    }

    return {
      outDirs: outDirs.filter((outDir): outDir is string => outDir != null),
      failedCount,
    };
  } finally {
    for (const conversionBatch of splitArrayIntoSubarrays(conversions, conversionConcurrency)) {
      await Promise.all(conversionBatch.map((conversion) => removeTempDir(conversion, logger)));
    }
  }
};

function getConversionConcurrency() {
  const rawValue = process.env.CONVERT_TO_JS_CONCURRENCY;
  const parsedValue = rawValue == null ? defaultConversionConcurrency : Number(rawValue);

  if (!Number.isInteger(parsedValue) || parsedValue < 1) {
    throw new Error(`CONVERT_TO_JS_CONCURRENCY must be a positive integer. Received: ${rawValue}`);
  }

  return parsedValue;
}

async function startScript() {
  const userFlags = process.argv.slice(2);
  const parts = userFlags[0] === 'split' ? ['1/4', '2/4', '3/4', '4/4'] : [null];
  let failedCount = 0;

  for (const part of parts) {
    if (part != null) {
      process.env.CONSTEL = part;
      consola.log('Start converting Part', process.env.CONSTEL);
    }
    failedCount += await batchPatternsAndConvert();
  }

  return failedCount;
}

async function batchPatternsAndConvert() {
  const allPatterns = getPatterns();
  const conversionConcurrency = getConversionConcurrency();
  const { outDirs, failedCount } = await performConversion(allPatterns, conversionConcurrency);

  await prettifyOutputs(outDirs, process.cwd(), logger);

  return failedCount;
}

startScript()
  .then((failedCount) => {
    if (failedCount > 0) {
      process.exit(1);
    }
  })
  .catch((error) => {
    logger.error(error);
    process.exit(1);
  });
