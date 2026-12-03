/* eslint-disable @typescript-eslint/no-use-before-define */

import type { TimeInterval } from '@js/common/charts';
import type { FormatObject } from '@js/common/core/localization';
import formatHelper from '@ts/core/format_helper';
import {
  applyDataTypePreset,
  getRawGlobalFormatByDataType,
  isLocaleOnlyFormat,
  withFormatLocale,
} from '@ts/core/global_format_config';
import type { DatesDifferences } from '@ts/core/utils/date';
import { dateUtils } from '@ts/core/utils/date';
import { adjust, getExponent, getPrecision } from '@ts/core/utils/math';
import {
  isDefined, isExponential, isFunction, isObject,
} from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { getAdjustedLog10 as log10 } from '@ts/viz/core/utils';
import type { PointInstance } from '@ts/viz/series/points/base_point';

interface SmartFormatterOptions {
  labelOptions: Record<string, ThemeValue>;
  ticks: ThemeValue[];
  tickInterval?: ThemeValue;
  type?: string;
  dataType?: string;
  logarithmBase?: number;
  showTransition?: boolean;
  point?: PointInstance;
}

interface FormatRangeOptions {
  startValue: ThemeValue;
  endValue: ThemeValue;
  tickInterval: ThemeValue;
  argumentFormat: ThemeValue;
  axisOptions: Pick<SmartFormatterOptions, 'dataType' | 'type' | 'logarithmBase'>;
}

const { abs, floor } = Math;

const EXPONENTIAL = 'exponential';
const formats = ['fixedPoint', 'thousands', 'millions', 'billions', 'trillions', EXPONENTIAL];
const dateUnitIntervals = ['millisecond', 'second', 'minute', 'hour', 'day', 'month', 'year'];
const INTERVALS_MAP = {
  week: 'day',
  quarter: 'month',
  // eslint-disable-next-line spellcheck/spell-checker
  shorttime: 'hour',
  longtime: 'second',
};

function patchFirstTickDiff(differences: DatesDifferences, tickFormatIndex: number): void {
  for (let i = tickFormatIndex; i < dateUnitIntervals.length - 1; i += 1) {
    const dateUnitInterval = dateUnitIntervals[i];
    if (i === tickFormatIndex) {
      setDateUnitInterval(differences, tickFormatIndex + (differences.millisecond ? 2 : 1));
      break;
    } else if (differences[dateUnitInterval] && differences.count > 1) {
      resetDateUnitInterval(differences, i);
      break;
    }
  }
}

function patchTickDiff(differences: DatesDifferences, tickFormatIndex: number): boolean {
  let patched = false;
  for (let i = dateUnitIntervals.length - 1; i >= tickFormatIndex; i -= 1) {
    const dateUnitInterval = dateUnitIntervals[i];
    if (differences[dateUnitInterval] && i - tickFormatIndex > 1) {
      for (let j = 0; j <= tickFormatIndex; j += 1) {
        resetDateUnitInterval(differences, j);
        patched = true;
      }
      break;
    }
  }
  return patched;
}

function getDatesDifferences(
  prevDate: Date,
  curDate: Date,
  nextDate?: Date,
  tickIntervalFormat?: ThemeValue,
): DatesDifferences {
  const intervalFormat = INTERVALS_MAP[tickIntervalFormat] || tickIntervalFormat;

  const tickFormatIndex = dateUnitIntervals.indexOf(intervalFormat);

  if (nextDate) {
    const nextDifferences = dateUtils.getDatesDifferences(curDate, nextDate);
    if (nextDifferences[intervalFormat]) {
      patchFirstTickDiff(nextDifferences, tickFormatIndex);
    }
    return nextDifferences;
  }
  const prevDifferences = dateUtils.getDatesDifferences(prevDate, curDate);
  const patched = patchTickDiff(prevDifferences, tickFormatIndex);
  if (!patched && prevDifferences.count === 1) {
    setDateUnitInterval(prevDifferences, tickFormatIndex);
  }
  return prevDifferences;
}

function resetDateUnitInterval(differences: DatesDifferences, intervalIndex: number): void {
  const dateUnitInterval = dateUnitIntervals[intervalIndex];

  if (differences[dateUnitInterval]) {
    differences[dateUnitInterval] = false;
    differences.count -= 1;
  }
}

function setDateUnitInterval(differences: DatesDifferences, intervalIndex: number): void {
  const dateUnitInterval = dateUnitIntervals[intervalIndex];

  if (differences[dateUnitInterval] === false) {
    differences[dateUnitInterval] = true;
    differences.count += 1;
  }
}

function getNoZeroIndex(str: string): number {
  return str.length - parseInt(str, 10).toString().length;
}

function getTransitionTickIndex(ticks: ThemeValue[], value: ThemeValue): number {
  let nearestTickIndex = 0;

  let minDiff = abs(value - ticks[0]);
  for (let i = 1; i < ticks.length; i += 1) {
    const curDiff = abs(value - ticks[i]);
    if (curDiff < minDiff) {
      minDiff = curDiff;
      nearestTickIndex = i;
    }
  }

  return nearestTickIndex;
}

function splitDecimalNumber(value: number): string[] {
  return value.toString().split('.');
}

function createFormat(type: ThemeValue): FormatObject {
  let formatType = type;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let formatter;

  if (isFunction(formatType)) {
    formatter = formatType;
    formatType = null;
  }
  return { type: formatType, formatter };
}

function formatLogarithmicNumber(tick: number, localeOnlyFormat?: ThemeValue): string {
  const log10Tick = log10(abs(tick));
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let type;

  if (log10Tick > 0) {
    type = formats[floor(log10Tick / 3)] || EXPONENTIAL;
  } else if (log10Tick < -4) {
    type = EXPONENTIAL;
  } else {
    return formatHelper.format(adjust(tick), localeOnlyFormat) as string;
  }

  return formatHelper.format(
    tick,
    withFormatLocale({ type, precision: 0 }, localeOnlyFormat?.locale),
  ) as string;
}

function getDateTimeFormat(
  tick: ThemeValue,
  { showTransition, ticks, tickInterval }: SmartFormatterOptions,
): FormatObject {
  let typeFormat: ThemeValue = dateUtils.getDateFormatByTickInterval(tickInterval);
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let prevDateIndex;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let nextDateIndex;

  if (showTransition && ticks.length) {
    const indexOfTick = ticks.map(Number).indexOf(+tick);
    if (ticks.length === 1 && indexOfTick === 0) {
      typeFormat = formatHelper.getDateFormatByTicks(ticks);
    } else {
      if (indexOfTick === -1) {
        prevDateIndex = getTransitionTickIndex(ticks, tick);
      } else {
        prevDateIndex = indexOfTick === 0 ? ticks.length - 1 : indexOfTick - 1;
        nextDateIndex = indexOfTick === 0 ? 1 : -1;
      }
      const datesDifferences = getDatesDifferences(
        ticks[prevDateIndex],
        tick,
        ticks[nextDateIndex],
        typeFormat,
      );
      typeFormat = formatHelper.getDateFormatByDifferences(datesDifferences, typeFormat);
    }
  }
  return createFormat(typeFormat);
}

function getFormatExponential(tick: number, tickInterval: number): number {
  const stringTick = abs(tick).toString();
  if (isExponential(tick)) {
    return Math.max(
      abs(getExponent(tick) - getExponent(tickInterval)),
      abs(getPrecision(tick) - getPrecision(tickInterval)),
    );
  }
  return abs(getNoZeroIndex(stringTick.split('.')[1]) - getExponent(tickInterval) + 1);
}

function getFormatWithModifier(
  tick: number,
  tickInterval: number,
): { precision: number; type: string } {
  const tickIntervalIndex = floor(log10(tickInterval));
  let precision = 0;
  const tickIndex = floor(log10(abs(tick)));
  let actualIndex = tickIndex;

  if (tickIndex - tickIntervalIndex >= 2) {
    actualIndex = tickIntervalIndex;
  }

  let indexOfFormat = floor(actualIndex / 3);
  const offset = indexOfFormat * 3;
  if (indexOfFormat < 0) {
    indexOfFormat = 0;
  }
  const typeFormat = formats[indexOfFormat] || formats[formats.length - 1];

  if (offset > 0) {
    const separatedTickInterval = splitDecimalNumber(tickInterval / 10 ** offset);
    if (separatedTickInterval[1]) {
      precision = separatedTickInterval[1].length;
    }
  }

  return { precision, type: typeFormat };
}

function getHighDiffFormat(diff: DatesDifferences): FormatObject {
  let stop = false;
  for (const i of Object.keys(diff)) {
    if (diff[i] === true || i === 'hour' || stop) {
      diff[i] = false;
      stop = true;
    } else if (diff[i] === false) {
      diff[i] = true;
    }
  }
  return createFormat(formatHelper.getDateFormatByDifferences(diff));
}

function getHighAndSelfDiffFormat(diff: DatesDifferences, interval: ThemeValue): FormatObject {
  let stop = false;
  for (const i of Object.keys(diff)) {
    if (stop) {
      diff[i] = false;
    } else if (i === interval) {
      stop = true;
    } else {
      diff[i] = true;
    }
  }
  return createFormat(formatHelper.getDateFormatByDifferences(diff));
}

function formatDateRange(startValue: Date, endValue: Date, tickInterval: ThemeValue): string {
  const diff = getDatesDifferences(startValue, endValue);
  const typeFormat = dateUtils.getDateFormatByTickInterval(tickInterval);
  const diffFormatType = formatHelper.getDateFormatByDifferences(diff, typeFormat);
  const diffFormat = createFormat(diffFormatType);
  const values: string[] = [];

  if (tickInterval in diff) {
    const rangeFormat = getHighAndSelfDiffFormat(
      getDatesDifferences(startValue, endValue),
      tickInterval,
    );
    const value = formatHelper.format(startValue, rangeFormat);

    if (value) {
      values.push(value);
    }
  } else {
    const rangeFormat = getHighDiffFormat(getDatesDifferences(startValue, endValue));
    const highValue = formatHelper.format(startValue, rangeFormat);

    if (highValue) {
      values.push(highValue);
    }
    values.push(`${formatHelper.format(startValue, diffFormat)} - ${formatHelper.format(endValue, diffFormat)}`);
  }

  return values.join(', ');
}

function processDateInterval(
  interval: Record<string, number> | TimeInterval | number | undefined,
): Record<string, number> | string | number | undefined {
  if (isObject(interval)) {
    const units: Record<string, number> = interval;
    const dateUnits = Object.keys(units);
    const sum = dateUnits.reduce((partialSum, k) => units[k] + partialSum, 0);
    if (sum === 1) {
      const dateUnit = dateUnits.filter((k) => units[k] === 1)[0];
      return dateUnit.slice(0, dateUnit.length - 1);
    }
  }
  return interval;
}

export function smartFormatter(tick: ThemeValue, options: SmartFormatterOptions): string {
  let tickValue = tick;
  let { tickInterval } = options;
  const stringTick = abs(tickValue).toString();
  let { format } = options.labelOptions;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let localeOnlyFormat;
  const { ticks } = options;
  const isLogarithmic = options.type === 'logarithmic';
  const globalFormatDataType = options.dataType === 'datetime' ? 'datetime' : 'number';

  if (ticks.length === 1 && ticks.indexOf(tickValue) === 0 && !isDefined(tickInterval)) {
    tickInterval = abs(tickValue) >= 1 ? 1 : adjust(1 - abs(tickValue), tickValue);
  }

  if (Object.is(tickValue, -0)) {
    tickValue = 0;
  }

  if (!isDefined(format)) {
    format = getRawGlobalFormatByDataType(globalFormatDataType);
  }

  if (isLocaleOnlyFormat(format)) {
    localeOnlyFormat = format;
    format = undefined;
  }

  if (!isDefined(format) && options.type !== 'discrete' && tickValue && (options.logarithmBase === 10 || !isLogarithmic)) {
    if (options.dataType !== 'datetime' && isDefined(tickInterval)) {
      if (ticks.length && !ticks.includes(tickValue)) {
        const indexOfTick = getTransitionTickIndex(ticks, tickValue);
        tickInterval = adjust(abs(tickValue - ticks[indexOfTick]), tickValue);
      }

      if (isLogarithmic) {
        return formatLogarithmicNumber(tickValue, localeOnlyFormat);
      }
      let separatedTickInterval = splitDecimalNumber(tickInterval);
      if (Number(separatedTickInterval) < 2) {
        separatedTickInterval = splitDecimalNumber(tickValue);
      }
      if (separatedTickInterval.length > 1 && !isExponential(tickInterval)) {
        format = {
          type: formats[0],
          precision: separatedTickInterval[1].length,
        };
      } else if (isExponential(tickInterval) && (stringTick.includes('.') || isExponential(tickValue))) {
        format = {
          type: EXPONENTIAL,
          precision: getFormatExponential(tickValue, tickInterval),
        };
      } else {
        format = getFormatWithModifier(tickValue, tickInterval);
      }
    } else if (options.dataType === 'datetime') {
      format = getDateTimeFormat(tickValue, options);
    }
  }

  format = isDefined(format)
    ? withFormatLocale(format, localeOnlyFormat?.locale)
    : applyDataTypePreset(localeOnlyFormat, globalFormatDataType);

  return formatHelper.format(tickValue, format) as string;
}

export function formatRange({
  startValue,
  endValue,
  tickInterval,
  argumentFormat,
  axisOptions: { dataType, type, logarithmBase },
}: FormatRangeOptions): string {
  if (type === 'discrete') {
    return '';
  }

  if (dataType === 'datetime') {
    return formatDateRange(startValue, endValue, processDateInterval(tickInterval));
  }

  const formatOptions = {
    ticks: [],
    type,
    dataType,
    tickInterval,
    logarithmBase,
    labelOptions: { format: argumentFormat },
  };
  return `${smartFormatter(startValue, formatOptions)} - ${smartFormatter(endValue, formatOptions)}`;
}
