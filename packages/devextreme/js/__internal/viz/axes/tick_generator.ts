/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable prefer-spread */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable no-restricted-syntax */
/* eslint-disable guard-for-in */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/no-use-before-define */

import type { TimeInterval, TimeIntervalConfig } from '@js/common/charts';
import { dateUtils } from '@ts/core/utils/date';
import { extend } from '@ts/core/utils/extend';
import { adjust, sign } from '@ts/core/utils/math';
import { isDefined, isString } from '@ts/core/utils/type';
import type { AxisBreak, VisibleAxisBreak } from '@ts/viz/axes/xy_axes';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import {
  getCategoriesInfo,
  getLog as mathLog,
  getLogExt as getLog,
  raiseTo as mathRaise,
  raiseToExt,
} from '@ts/viz/core/utils';

type TickBreak = AxisBreak & Partial<Pick<VisibleAxisBreak, 'cumulativeWidth'>>;

interface TickGeneratorOptions {
  axisType?: string;
  dataType?: string;
  logBase?: number;
  allowNegatives?: boolean;
  linearThreshold?: number;
  axisDivisionFactor: number;
  minorAxisDivisionFactor: number;
  numberMultipliers?: number[];
  calculateMinors?: boolean;
  allowDecimals?: boolean;
  endOnTick?: boolean;
  incidentOccurred: IncidentOccurred;
  firstDayOfWeek?: number;
  skipTickGeneration?: boolean;
  skipCalculationLimits?: boolean;
  generateExtraTick?: boolean;
  minTickInterval?: ThemeValue;
  rangeIsEmpty?: boolean;
}

type TickValue = number | Date;

type DateTickInterval = TimeIntervalConfig;

interface TickData<TValue = ThemeValue> {
  min: TValue;
  max: TValue;
  categories?: ThemeValue[];
  isSpacedMargin?: boolean;
}

interface BusinessViewInfo<TInterval = ThemeValue> {
  screenDelta: number;
  businessDelta: number;
  axisDivisionFactor: number;
  isSpacedMargin?: boolean;
  interval: TInterval;
}

interface CustomTicks<TValue = ThemeValue> {
  majors?: TValue[];
  minors?: TValue[];
}

interface TicksResult<TValue = ThemeValue, TInterval = ThemeValue> {
  ticks: TValue[];
  tickInterval: TInterval;
  minorTicks?: TValue[];
  minorTickInterval?: TInterval;
  breaks?: TickBreak[];
}

interface MinorTicksState<TValue = ThemeValue> {
  prevTick: TValue | null;
  minors: TValue[];
}

interface GeneratedTicks<TValue = ThemeValue, TInterval = ThemeValue>
  extends TicksResult<TValue, TInterval> {
  minorTicks: TValue[];
}

type Converter<TIn = ThemeValue, TOut = ThemeValue> = (value: TIn) => TOut;

type Rounding<TValue = ThemeValue, TInterval = ThemeValue> = (
  value: TValue,
  interval: TInterval,
) => TValue;

type MinValueCorrector<TValue = ThemeValue, TInterval = ThemeValue> = (
  value: TValue,
  interval: TInterval,
  businessViewInfo?: BusinessViewInfo<TInterval>,
  forceEndOnTick?: boolean,
) => TValue;

type MinorValueCorrector<TValue = ThemeValue, TInterval = ThemeValue> = (
  value: TValue,
  interval: TInterval,
  min?: TValue,
) => TValue;

type EndOnTickResolver<TValue = ThemeValue, TInterval = ThemeValue> = (
  curValue: TValue,
  tickValue: TValue,
  interval: TInterval,
  businessViewInfo: BusinessViewInfo<TInterval>,
) => boolean;

type IntervalAdder<TValue = ThemeValue, TInterval = ThemeValue> = (
  value: TValue,
  interval: TInterval,
  isNegative?: boolean,
) => TValue;

type IntervalAdjuster<TInterval = ThemeValue> = (
  interval: number,
  multipliers?: ThemeValue,
  onlyIntegers?: ThemeValue,
  gapSize?: ThemeValue,
) => TInterval;

type TickIntervalCalculator<TInterval = ThemeValue> = (
  businessDelta: number,
  screenDelta: number,
  tickInterval: TInterval | undefined,
  forceTickInterval: boolean | undefined,
  axisDivisionFactor: number,
  multipliers?: ThemeValue,
  allowDecimals?: boolean,
  addTickCount?: number,
  gapSize?: ThemeValue,
  minTickInterval?: TInterval,
) => TInterval;

type MinorTickIntervalCalculator<TInterval = ThemeValue> = (
  businessDelta: number,
  screenDelta: number,
  tickInterval: TInterval | undefined,
  axisDivisionFactor: number,
) => TInterval;

type MinorTickIntervalUpdater<TValue = ThemeValue, TInterval = ThemeValue> = (
  minorTickInterval: TInterval,
  tick: TValue,
  prevTick: TValue,
  factor: number,
) => TInterval;

type BusinessDeltaGetter<TValue = ThemeValue> = (
  data: TickData<TValue>,
  breaks?: TickBreak[],
) => number;

type CustomTicksIntervalGetter<TValue = ThemeValue, TInterval = ThemeValue> = (
  ticks?: (TValue | number)[],
) => TInterval;

type TicksCalculator<TValue = ThemeValue, TInterval = ThemeValue> = (
  data: TickData<TValue>,
  tickInterval: TInterval,
  endOnTick: boolean | undefined,
  gaps: TickBreak[],
  breaks: TickBreak[],
  businessDelta: number,
  screenDelta: number,
  axisDivisionFactor: number,
  generateExtraTick?: boolean,
) => TValue[];

type MinorTicksCalculator<TValue = ThemeValue, TInterval = ThemeValue> = (
  min: TValue,
  max: TValue,
  majorTicks: TValue[],
  minorTickInterval: TInterval,
  tickInterval: TInterval,
  breaks: TickBreak[],
  maxCount?: number,
) => TValue[];

type ScaleBreaksProcessor<TValue = ThemeValue, TInterval = ThemeValue> = (
  breaks: TickBreak[],
  ticks: TValue[],
  tickInterval: TInterval,
) => TickBreak[];

type TicksGeneratorFunction<TValue = ThemeValue, TInterval = ThemeValue> = (
  data: TickData<TValue>,
  screenDelta: number,
  tickInterval?: TInterval,
  forceTickInterval?: boolean,
  customTicks?: CustomTicks<TValue>,
  minorTickInterval?: TInterval,
  minorTickCount?: number,
  breaks?: TickBreak[],
) => TicksResult<TValue, TInterval>;

const { convertDateUnitToMilliseconds, dateToMilliseconds } = dateUtils;
const math = Math;
const mathAbs = math.abs;
const mathFloor = math.floor;
const mathCeil = math.ceil;
const mathPow = math.pow;

const NUMBER_MULTIPLIERS = [1, 2, 2.5, 5];
const LOGARITHMIC_MULTIPLIERS = [1, 2, 3, 5];
const DATETIME_MULTIPLIERS = {
  millisecond: [1, 2, 5, 10, 25, 50, 100, 250, 500],
  second: [1, 2, 3, 5, 10, 15, 20, 30],
  minute: [1, 2, 3, 5, 10, 15, 20, 30],
  hour: [1, 2, 3, 4, 6, 8, 12],
  day: [1, 2],
  week: [1, 2],
  month: [1, 2, 3, 6],
};
const DATETIME_MULTIPLIERS_WITH_BIG_WEEKEND = extend({}, DATETIME_MULTIPLIERS, {
  day: [1],
});
const DATETIME_MINOR_MULTIPLIERS = {
  millisecond: [1, 2, 5, 10, 25, 50, 100, 250, 500],
  second: [1, 2, 3, 5, 10, 15, 20, 30],
  minute: [1, 2, 3, 5, 10, 15, 20, 30],
  hour: [1, 2, 3, 4, 6, 8, 12],
  day: [1, 2, 3, 7, 14],
  month: [1, 2, 3, 6],
};
const MINOR_DELIMITERS = [2, 4, 5, 8, 10];
const VISIBILITY_DELIMITER = 3;

const MINUTE = 60 * 1000;

function dummyGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  return function (
    data,
    screenDelta,
    tickInterval,
    forceTickInterval,
  ): { ticks: number[]; tickInterval: number } {
    let count = mathFloor(screenDelta / options.axisDivisionFactor);
    count = count < 1 ? 1 : count;
    const interval = screenDelta / count;

    return {
      ticks:
        interval > 0
          ? Array.apply(null, new Array(count + 1)).map((_, i: number) => interval * i)
          : [],
      tickInterval: interval,
    };
  };
}

function discreteGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  return function (data, screenDelta, tickInterval, forceTickInterval): TicksResult {
    const { categories } = getCategoriesInfo(
      data.categories as ThemeValue[],
      data.min,
      data.max,
    );

    return {
      ticks: categories,
      tickInterval: mathCeil(categories.length * options.axisDivisionFactor / screenDelta),
    };
  };
}

const getValue = <T>(value: T): T => value;
const getLogValue = (
  base: number,
  allowNegatives?: boolean,
  linearThreshold?: number,
) => (value: number): number => getLog(
  value,
  base,
  allowNegatives,
  linearThreshold,
);
const raiseTo = (
  base: number,
  allowNegatives?: boolean,
  linearThreshold?: number,
) => (value: number): number => raiseToExt(
  value,
  base,
  allowNegatives,
  linearThreshold,
);
const mathRaiseTo = (base: number) => (value: number): number => mathRaise(value, base);
const logAbsValue = (base: number) => (
  value: number,
): number => (value === 0 ? 0 : mathLog(mathAbs(value), base));

const correctValueByInterval = (
  post: Converter<number, number>,
  round: (x: number) => number,
  getValue: Converter<number, number>,
) => (value: number, interval: number): number => adjust(
  post(round(adjust(getValue(value) / interval)) * interval),
);

function correctMinValueByEndOnTick<TValue extends TickValue, TInterval>(
  floorFunc: Rounding<TValue, TInterval>,
  ceilFunc: Rounding<TValue, TInterval>,
  resolveEndOnTick: EndOnTickResolver<TValue, TInterval>,
  endOnTick?: boolean,
): MinValueCorrector<TValue, TInterval> {
  if (isDefined(endOnTick)) {
    return endOnTick ? floorFunc : ceilFunc;
  }
  return function (value, interval, businessViewInfo, forceEndOnTick): TValue {
    const floorTickValue = floorFunc(value, interval);

    if (
      Number(value) - Number(floorTickValue) === 0
      || !isDefined(businessViewInfo)
      || resolveEndOnTick(value, floorTickValue, interval, businessViewInfo)
      || forceEndOnTick
    ) {
      return floorTickValue;
    }
    return ceilFunc(value, interval);
  };
}

function resolveEndOnTick(
  curValue: number,
  tickValue: number,
  interval: number,
  businessViewInfo: BusinessViewInfo<number>,
): boolean {
  const prevTickDataDiff = interval - mathAbs(tickValue - curValue);
  const intervalCount = math.max(mathCeil(businessViewInfo.businessDelta / interval), 2);
  const businessRatio = businessViewInfo.screenDelta / (intervalCount * interval);
  const potentialTickScreenDiff = math.round(businessRatio * prevTickDataDiff);
  const delimiterFactor = getLog(
    (businessRatio * interval) / businessViewInfo.axisDivisionFactor,
    2,
  ) + 1;
  const delimiterMultiplier = (businessViewInfo.isSpacedMargin ? 2 : 1) * delimiterFactor;
  const screenDelimiter = math.round(VISIBILITY_DELIMITER * delimiterMultiplier);
  return (
    businessViewInfo.businessDelta > businessViewInfo.interval
    && potentialTickScreenDiff >= screenDelimiter
  );
}

function resolveEndOnTickLog(base: number): EndOnTickResolver<number, number> {
  return function (curValue, tickValue, interval, businessViewInfo): boolean {
    return resolveEndOnTick(
      getLog(curValue, base),
      getLog(tickValue, base),
      interval,
      businessViewInfo,
    );
  };
}

function resolveEndOnTickDate(
  curValue: Date,
  tickValue: Date,
  interval: DateTickInterval,
  businessViewInfo: BusinessViewInfo<DateTickInterval>,
): boolean {
  return resolveEndOnTick(
    curValue.valueOf(),
    tickValue.valueOf(),
    dateToMilliseconds(interval),
    // @ts-expect-error the date interval reaches the numeric comparison as is
    businessViewInfo,
  );
}

function getBusinessDelta<TValue extends TickValue>(
  data: TickData<TValue>,
  breaks?: TickBreak[],
): number {
  let spacing = 0;
  if (breaks) {
    spacing = breaks.reduce((prev, item) => prev + (item.to - item.from), 0);
  }
  return mathAbs(Number(data.max) - Number(data.min) - spacing);
}

function getBusinessDeltaLog(
  base: number,
  allowNegatives?: boolean,
  linearThreshold?: number,
): BusinessDeltaGetter<number> {
  const getLog = getLogValue(base, allowNegatives, linearThreshold);
  return function (data, breaks): number {
    let spacing = 0;
    if (breaks) {
      spacing = breaks.reduce((prev, item) => prev + mathAbs(getLog(item.to / item.from)), 0);
    }
    return mathCeil(mathAbs(getLog(data.max) - getLog(data.min)) - spacing);
  };
}

function getIntervalByFactor(
  businessDelta: number,
  screenDelta: number,
  axisDivisionFactor: number,
  addTickCount?: number,
): number {
  let count = (screenDelta / axisDivisionFactor) - (addTickCount || 0);
  count = count < 1 ? 1 : count;

  return businessDelta / count;
}

function getMultiplierFactor(interval: number, factorDelta?: number): number {
  return 10 ** (mathFloor(getLog(interval, 10)) + (factorDelta || 0));
}

function calculateTickInterval(
  businessDelta: number,
  screenDelta: number,
  tickInterval: number | undefined,
  forceTickInterval: boolean | undefined,
  axisDivisionFactor: number,
  multipliers?: number[],
  allowDecimals?: boolean,
  addTickCount?: number,
  _?: ThemeValue,
  minTickInterval?: number,
): number {
  const interval = getIntervalByFactor(
    businessDelta,
    screenDelta,
    axisDivisionFactor,
    addTickCount,
  );
  let result = 1;
  const onlyIntegers = allowDecimals === false;

  if (!forceTickInterval || !tickInterval) {
    if (interval >= 1 || (!onlyIntegers && interval > 0)) {
      result = adjustInterval(interval, multipliers, onlyIntegers);
    }

    if (!tickInterval || (!forceTickInterval && tickInterval < result)) {
      tickInterval = result;
    }
  }

  if (!forceTickInterval && minTickInterval) {
    minTickInterval = adjustInterval(minTickInterval, multipliers, onlyIntegers);
    if (minTickInterval > tickInterval) {
      tickInterval = minTickInterval;
    }
  }

  return tickInterval;
}

function adjustInterval(interval: number, multipliers?: number[], onlyIntegers?: boolean): number {
  const factor = getMultiplierFactor(interval, -1);
  let result = 1;

  multipliers = multipliers || NUMBER_MULTIPLIERS;

  if (interval > 0) {
    interval /= factor;
    result = multipliers.concat(multipliers[0] * 10).map((m) => 10 * m).reduce((r, m) => {
      if (factor === 0.1 && onlyIntegers && m === 25) {
        return r;
      }
      return r < interval ? m : r;
    }, 0);
    result = adjust(result * factor, factor);
  }
  return result;
}

function calculateMinorTickInterval(
  businessDelta: number,
  screenDelta: number,
  tickInterval: number | undefined,
  axisDivisionFactor: number,
): number {
  const interval = getIntervalByFactor(businessDelta, screenDelta, axisDivisionFactor);

  return tickInterval || MINOR_DELIMITERS.reduce((r, d) => {
    const cur = businessDelta / d;
    return cur >= interval ? cur : r;
  }, 0);
}

function getCalculateTickIntervalLog(
  skipCalculationLimits?: boolean,
): TickIntervalCalculator<number> {
  return function (
    businessDelta,
    screenDelta,
    tickInterval,
    forceTickInterval,
    axisDivisionFactor,
    multipliers,
    allowDecimals,
    _,
    __,
    minTickInterval,
  ): number {
    const interval = getIntervalByFactor(businessDelta, screenDelta, axisDivisionFactor);
    let result = 0;
    const adjustInterval = getAdjustIntervalLog(skipCalculationLimits);

    if (!forceTickInterval || !tickInterval) {
      if (interval > 0) {
        result = adjustInterval(interval, multipliers);
      }

      if (!tickInterval || (!forceTickInterval && tickInterval < result)) {
        tickInterval = result;
      }
    }

    if (!forceTickInterval && minTickInterval) {
      minTickInterval = adjustInterval(minTickInterval, multipliers);
      if (minTickInterval > tickInterval) {
        tickInterval = minTickInterval;
      }
    }

    return tickInterval;
  };
}

function getAdjustIntervalLog(
  skipCalculationLimits?: boolean,
): (interval: number, multipliers?: number[]) => number {
  return function (interval, multipliers): number {
    let factor = getMultiplierFactor(interval);

    multipliers = multipliers || LOGARITHMIC_MULTIPLIERS;

    if (!skipCalculationLimits && factor < 1) {
      factor = 1;
    }
    return multipliers
      .concat(multipliers[0] * 10)
      .reduce((r, m) => (r < interval ? m * factor : r), 0);
  };
}

function getDataTimeMultipliers(gapSize?: number): typeof DATETIME_MULTIPLIERS {
  if (gapSize && gapSize > 2) {
    return DATETIME_MULTIPLIERS_WITH_BIG_WEEKEND;
  }
  return DATETIME_MULTIPLIERS;
}

function numbersReducer(interval: number, key: string): (r: ThemeValue, m: number) => ThemeValue {
  return function (r, m): ThemeValue {
    if (!r && interval <= convertDateUnitToMilliseconds(key as TimeInterval, m)) {
      r = {};
      r[`${key}s`] = m;
    }
    return r;
  };
}

function yearsReducer(interval: number, factor: number): (r: ThemeValue, m: number) => ThemeValue {
  return function (r, m): ThemeValue {
    const years = factor * m;
    if (!r && interval <= convertDateUnitToMilliseconds('year', years) && years !== 2.5) {
      r = { years };
    }
    return r;
  };
}

function calculateTickIntervalDateTime(
  businessDelta: number,
  screenDelta: number,
  tickInterval: DateTickInterval | undefined,
  forceTickInterval: boolean | undefined,
  axisDivisionFactor: number,
  multipliers?: ThemeValue,
  allowDecimals?: boolean,
  addTickCount?: number,
  gapSize?: number,
  minTickInterval?: ThemeValue,
): DateTickInterval {
  if (!forceTickInterval || !tickInterval) {
    const result = adjustIntervalDateTime(
      getIntervalByFactor(businessDelta, screenDelta, axisDivisionFactor),
      multipliers,
      null,
      gapSize,
    );

    if (
      !tickInterval
      || (!forceTickInterval && dateToMilliseconds(tickInterval) <= dateToMilliseconds(result))
    ) {
      tickInterval = result;
    }
  }

  if (!forceTickInterval && minTickInterval) {
    minTickInterval = adjustIntervalDateTime(minTickInterval, multipliers, null, gapSize);
    if (dateToMilliseconds(minTickInterval) > dateToMilliseconds(tickInterval)) {
      tickInterval = minTickInterval;
    }
  }

  return tickInterval;
}

function adjustIntervalDateTime(
  interval: number,
  multipliers?: ThemeValue,
  _?: ThemeValue,
  gapSize?: number,
): ThemeValue {
  let result;

  multipliers = multipliers || getDataTimeMultipliers(gapSize);

  for (const key in multipliers) {
    result = multipliers[key].reduce(numbersReducer(interval, key), result);
    if (result) {
      break;
    }
  }
  if (!result) {
    for (let factor = 1; ; factor *= 10) {
      result = NUMBER_MULTIPLIERS.reduce(yearsReducer(interval, factor), result);
      if (result) {
        break;
      }
    }
  }
  return result;
}

function calculateMinorTickIntervalDateTime(
  businessDelta: number,
  screenDelta: number,
  tickInterval: DateTickInterval | undefined,
  axisDivisionFactor: number,
): DateTickInterval {
  return calculateTickIntervalDateTime(
    businessDelta,
    screenDelta,
    tickInterval,
    true,
    axisDivisionFactor,
    DATETIME_MINOR_MULTIPLIERS,
  );
}

function getTickIntervalByCustomTicks<TValue extends TickValue, TInterval>(
  getValue: Converter<TValue | number, TickValue>,
  postProcess: Converter<number>,
): CustomTicksIntervalGetter<TValue, TInterval> {
  return (ticks): ThemeValue => (ticks
    ? postProcess(
      mathAbs(adjust(Number(getValue(ticks[1])) - Number(getValue(ticks[0])))),
    ) || undefined
    : undefined);
}

function addInterval(value: Date, interval: ThemeValue, isNegative?: boolean): Date;
function addInterval(value: number, interval: ThemeValue, isNegative?: boolean): number;
function addInterval(value: ThemeValue, interval: ThemeValue, isNegative?: boolean): Date | number {
  return dateUtils.addInterval(value, interval, isNegative);
}

function addIntervalLog(
  log: Converter<number, number>,
  raise: Converter<number, number>,
): IntervalAdder<number, number> {
  return (value, interval, isNegative): number => raise(
    addInterval(log(value), interval, isNegative),
  );
}

function addIntervalDate(value: Date, interval: DateTickInterval, isNegative?: boolean): Date {
  return addInterval(value, interval, isNegative);
}

function addIntervalWithBreaks<TValue extends TickValue, TInterval>(
  addInterval: IntervalAdder<TValue, TInterval>,
  breaks: TickBreak[],
  correctValue: Rounding<TValue, TInterval>,
): IntervalAdder<TValue, TInterval> {
  breaks = breaks.filter((b) => !b.gapSize);

  return function (value, interval, isNegative): TValue {
    let breakSize;

    value = addInterval(value, interval, isNegative);

    if (!breaks.every((item) => {
      if (value >= addInterval(item.from, interval) && addInterval(value, interval) < item.to) {
        breakSize = item.to - item.from
          - 2 * (Number(addInterval(item.from, interval)) - item.from);
      }
      return !breakSize;
    })) {
      value = correctValue(addInterval(value, breakSize), interval);
    }
    return value;
  };
}

function calculateTicks<TValue extends TickValue, TInterval>(
  addInterval: IntervalAdder<TValue, TInterval>,
  correctMinValue: MinValueCorrector<TValue, TInterval>,
  adjustInterval: IntervalAdjuster<TInterval>,
  resolveEndOnTick: EndOnTickResolver<TValue, TInterval>,
): TicksCalculator<TValue, TInterval> {
  return function (
    data,
    tickInterval,
    endOnTick,
    gaps,
    breaks,
    businessDelta,
    screenDelta,
    axisDivisionFactor,
    generateExtraTick,
  ): TValue[] {
    const correctTickValue = correctTickValueOnGapSize(addInterval, gaps);
    const { min, max } = data;
    const businessViewInfo = {
      screenDelta,
      businessDelta,
      axisDivisionFactor,
      isSpacedMargin: data.isSpacedMargin,
      interval: tickInterval,
    };
    let cur = correctMinValue(min, tickInterval, businessViewInfo);
    const ticks: TValue[] = [];

    if (breaks?.length) {
      addInterval = addIntervalWithBreaks(addInterval, breaks, correctMinValue);
    }

    if (cur > max) {
      cur = correctMinValue(min, adjustInterval(businessDelta / 2), businessViewInfo);
      if (cur > max) {
        endOnTick = true;
        cur = correctMinValue(min, tickInterval, businessViewInfo, endOnTick);
      }
    }
    cur = correctTickValue(cur);

    let prev;
    while ((cur < max && cur !== prev) || (generateExtraTick && cur <= max)) {
      ticks.push(cur);
      prev = cur;
      cur = correctTickValue(addInterval(cur, tickInterval));
    }
    if (
      endOnTick
      || Number(cur) - Number(max) === 0
      || (!isDefined(endOnTick) && resolveEndOnTick(max, cur, tickInterval, businessViewInfo))
    ) {
      ticks.push(cur);
    }
    return ticks;
  };
}

function calculateMinorTicks<TValue extends TickValue, TInterval>(
  updateTickInterval: MinorTickIntervalUpdater<TValue, TInterval>,
  addInterval: IntervalAdder<TValue, TInterval>,
  correctMinValue: MinorValueCorrector<TValue, TInterval>,
  correctTickValue: Rounding<TValue, TInterval>,
  ceil: MinorValueCorrector<TValue, TInterval>,
): MinorTicksCalculator<TValue, TInterval> {
  return function (
    min,
    max,
    majorTicks,
    minorTickInterval,
    tickInterval,
    breaks,
    maxCount,
  ): TValue[] {
    const factor = Number(tickInterval) / Number(minorTickInterval);
    const lastMajor = majorTicks[majorTicks.length - 1];
    const firstMajor = majorTicks[0];
    let tickBalance = Number(maxCount) - 1;

    if (breaks?.length) {
      addInterval = addIntervalWithBreaks(addInterval, breaks, correctMinValue);
    }

    minorTickInterval = updateTickInterval(minorTickInterval, firstMajor, firstMajor, factor);

    if (minorTickInterval === 0) {
      return [];
    }

    // min to first tick
    let cur = correctTickValue(correctMinValue(min, tickInterval, min), minorTickInterval);
    minorTickInterval = updateTickInterval(minorTickInterval, firstMajor, cur, factor);
    let ticks: TValue[] = [];

    while (cur < firstMajor && (!tickBalance || tickBalance > 0)) {
      cur >= min && ticks.push(cur);
      tickBalance -= 1;
      cur = addInterval(cur, minorTickInterval);
    }

    // between ticks
    const middleTicks = majorTicks.reduce((r: MinorTicksState<TValue>, tick) => {
      tickBalance = Number(maxCount) - 1;
      if (r.prevTick === null) {
        r.prevTick = tick;
        return r;
      }

      minorTickInterval = updateTickInterval(minorTickInterval, tick, r.prevTick, factor);
      let cur = correctTickValue(r.prevTick, minorTickInterval);
      while (cur < tick && (!tickBalance || tickBalance > 0)) {
        cur !== r.prevTick && r.minors.push(cur);
        tickBalance -= 1;
        cur = addInterval(cur, minorTickInterval);
      }

      r.prevTick = tick;
      return r;
    }, { prevTick: null, minors: [] });

    ticks = ticks.concat(middleTicks.minors);

    // last tick to max
    const maxValue = ceil(max, tickInterval, min);
    minorTickInterval = updateTickInterval(minorTickInterval, maxValue, maxValue, factor);
    cur = correctTickValue(lastMajor, minorTickInterval);
    let prev;
    while (cur < max && cur !== prev) {
      ticks.push(cur);
      prev = cur;
      cur = addInterval(cur, minorTickInterval);
    }

    if ((Number(lastMajor) - Number(max)) !== 0 && (Number(cur) - Number(max) === 0)) {
      ticks.push(cur);
    }

    return ticks;
  };
}

function filterTicks<TValue>(ticks: TValue[], breaks: TickBreak[]): TValue[] {
  if (breaks.length) {
    const result = breaks.reduce((result: [TValue[], number], b): [TValue[], number] => {
      const tmpTicks: TValue[] = [];
      let i = result[1];
      for (; i < ticks.length; i += 1) {
        const tickValue = ticks[i];

        if (tickValue < b.from) {
          tmpTicks.push(tickValue);
        }
        if (tickValue >= b.to) {
          break;
        }
      }
      return [result[0].concat(tmpTicks), i];
    }, [[], 0]);

    return result[0].concat(ticks.slice(result[1]));
  }
  return ticks;
}

function correctTickValueOnGapSize<TValue, TInterval>(
  addInterval: IntervalAdder<TValue, TInterval>,
  breaks: TickBreak[],
): Converter<TValue, TValue> {
  return function (value): TValue {
    let gapSize;

    if (!breaks.every((item) => {
      if (value >= item.from && value < item.to) {
        gapSize = item.gapSize;
      }
      return !gapSize;
    })) {
      value = addInterval(value, gapSize);
    }

    return value;
  };
}

function generator<TValue extends TickValue, TInterval>(
  options: TickGeneratorOptions,
  getBusinessDelta: BusinessDeltaGetter<TValue>,
  calculateTickInterval: TickIntervalCalculator<TInterval>,
  calculateMinorTickInterval: MinorTickIntervalCalculator<TInterval>,
  getMajorTickIntervalByCustomTicks: CustomTicksIntervalGetter<TValue, TInterval>,
  getMinorTickIntervalByCustomTicks: CustomTicksIntervalGetter<TValue, TInterval>,
  convertTickInterval: Converter<TInterval, number>,
  calculateTicks: TicksCalculator<TValue, TInterval>,
  calculateMinorTicks: MinorTicksCalculator<TValue, TInterval>,
  processScaleBreaks: ScaleBreaksProcessor<TValue, TInterval>,
): TicksGeneratorFunction<TValue, TInterval> {
  type Ticks = GeneratedTicks<TValue, TInterval>;

  function processCustomTicks(customTicks: CustomTicks<TValue>): Ticks {
    return {
      tickInterval: getMajorTickIntervalByCustomTicks(customTicks.majors),
      ticks: customTicks.majors || [],
      minorTickInterval: getMinorTickIntervalByCustomTicks(customTicks.minors),
      minorTicks: customTicks.minors || [],
    };
  }

  function correctUserTickInterval(
    tickInterval: TInterval | undefined,
    businessDelta: number,
    limit: number,
  ): TInterval | undefined {
    if (tickInterval && businessDelta / convertTickInterval(tickInterval) >= limit + 1) {
      options.incidentOccurred('W2003');
      tickInterval = undefined;
    }
    return tickInterval;
  }

  function generateMajorTicks(
    ticks: Ticks,
    data: TickData<TValue>,
    businessDelta: number,
    screenDelta: number,
    tickInterval: TInterval | undefined,
    forceTickInterval: boolean | undefined,
    customTicks: CustomTicks<TValue>,
    breaks: TickBreak[],
  ): Ticks {
    if (customTicks.majors) {
      ticks.breaks = breaks;
      return ticks;
    }

    const gaps = breaks.filter((b) => b.gapSize);
    let majorTicks: TValue[];

    tickInterval = options.skipCalculationLimits
      ? tickInterval
      : correctUserTickInterval(tickInterval, businessDelta, screenDelta);
    tickInterval = calculateTickInterval(
      businessDelta,
      screenDelta,
      tickInterval,
      forceTickInterval,
      options.axisDivisionFactor,
      options.numberMultipliers,
      options.allowDecimals,
      breaks.length,
      // eslint-disable-next-line @typescript-eslint/prefer-optional-chain
      gaps[0] && gaps[0].gapSize.days,
      options.minTickInterval,
    );

    if (!options.skipTickGeneration) {
      majorTicks = calculateTicks(
        data,
        tickInterval,
        options.endOnTick,
        gaps,
        breaks,
        businessDelta,
        screenDelta,
        options.axisDivisionFactor,
        options.generateExtraTick,
      );

      breaks = processScaleBreaks(breaks, majorTicks, tickInterval);

      majorTicks = filterTicks(majorTicks, breaks);
      ticks.breaks = breaks;

      ticks.ticks = ticks.ticks.concat(majorTicks);
    }
    ticks.tickInterval = tickInterval;
    return ticks;
  }

  function generateMinorTicks(
    ticks: Ticks,
    data: TickData<TValue>,
    businessDelta: number,
    screenDelta: number,
    minorTickInterval: TInterval | undefined,
    minorTickCount: number | undefined,
    customTicks: CustomTicks<TValue>,
  ): Ticks {
    if (!options.calculateMinors) {
      return ticks;
    }
    if (customTicks.minors) {
      return ticks;
    }

    const minorBusinessDelta = convertTickInterval(ticks.tickInterval);
    const minorScreenDelta = (screenDelta * minorBusinessDelta) / businessDelta;
    const { breaks } = ticks as { breaks: TickBreak[] };

    if (!minorTickInterval && minorTickCount) {
      minorTickInterval = getMinorTickIntervalByCustomTicks([
        minorBusinessDelta / (minorTickCount + 1),
        (minorBusinessDelta / (minorTickCount + 1)) * 2,
      ]);
    } else {
      minorTickCount = undefined;
    }

    minorTickInterval = correctUserTickInterval(
      minorTickInterval,
      minorBusinessDelta,
      minorScreenDelta,
    );

    minorTickInterval = calculateMinorTickInterval(
      minorBusinessDelta,
      minorScreenDelta,
      minorTickInterval,
      options.minorAxisDivisionFactor,
    );
    ticks.minorTicks = filterTicks(
      ticks.minorTicks.concat(
        calculateMinorTicks(
          data.min,
          data.max,
          ticks.ticks,
          minorTickInterval,
          ticks.tickInterval,
          breaks,
          minorTickCount,
        ),
      ),
      breaks,
    );
    ticks.minorTickInterval = minorTickInterval;

    return ticks;
  }

  return function (
    data,
    screenDelta,
    tickInterval,
    forceTickInterval,
    customTicks,
    minorTickInterval,
    minorTickCount,
    breaks,
  ): TicksResult<TValue, TInterval> {
    customTicks = customTicks || {};

    const businessDelta = getBusinessDelta(data, breaks);
    let result = processCustomTicks(customTicks);

    if (!isNaN(businessDelta)) {
      if (businessDelta === 0 && !customTicks.majors) {
        result.ticks = [data.min];
      } else {
        result = generateMajorTicks(
          result,
          data,
          businessDelta,
          screenDelta,
          tickInterval,
          forceTickInterval,
          customTicks,
          breaks || [],
        );
        if (!options.skipTickGeneration && businessDelta > 0) {
          result = generateMinorTicks(
            result,
            data,
            businessDelta,
            screenDelta,
            minorTickInterval,
            minorTickCount,
            customTicks,
          );
        }
      }
    }

    return result;
  };
}

function getBaseTick(
  breakValue: ThemeValue,
  [tick, insideTick]: ThemeValue[],
  interval: number,
  getValue: Converter,
): ThemeValue {
  if (!isDefined(tick) || mathAbs(getValue(breakValue) - getValue(tick)) / interval > 0.25) {
    if (isDefined(insideTick) && mathAbs(getValue(insideTick) - getValue(tick)) / interval < 2) {
      tick = insideTick;
    } else if (!isDefined(tick)) {
      tick = breakValue;
    }
  }

  return tick;
}

function getScaleBreaksProcessor(
  convertTickInterval: Converter,
  getValue: Converter,
  addCorrection: (value: ThemeValue, correction: number) => ThemeValue,
): ScaleBreaksProcessor {
  return function (breaks, ticks, tickInterval): TickBreak[] {
    const interval: number = convertTickInterval(tickInterval);
    const correction = interval * 0.5;

    return breaks.reduce((result: TickBreak[], b) => {
      let breakTicks = ticks.filter((tick) => tick <= b.from);
      const from = addCorrection(
        getBaseTick(
          b.from,
          ([] as ThemeValue[]).concat(breakTicks[breakTicks.length - 1], ticks[breakTicks.length]),
          interval,
          getValue,
        ),
        correction,
      );

      breakTicks = ticks.filter((tick) => tick >= b.to);
      const to = addCorrection(
        getBaseTick(
          b.to,
          ([] as ThemeValue[]).concat(breakTicks[0], ticks[ticks.length - breakTicks.length - 1]),
          interval,
          getValue,
        ),
        -correction,
      );

      if (getValue(to) - getValue(from) < interval && !b.gapSize) {
        return result;
      }
      if (b.gapSize) {
        return result.concat([b]);
      }
      return result.concat([{
        from,
        to,
        cumulativeWidth: b.cumulativeWidth,
      }]);
    }, []);
  };
}

function numericGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  const floor = correctValueByInterval(getValue, mathFloor, getValue);
  const ceil = correctValueByInterval(getValue, mathCeil, getValue);
  const calculateTickIntervalByCustomTicks = getTickIntervalByCustomTicks<number, number>(
    getValue,
    getValue,
  );

  return generator<number, number>(
    options,
    getBusinessDelta,
    calculateTickInterval,
    calculateMinorTickInterval,
    calculateTickIntervalByCustomTicks,
    calculateTickIntervalByCustomTicks,
    getValue,
    calculateTicks(
      addInterval,
      correctMinValueByEndOnTick(floor, ceil, resolveEndOnTick, options.endOnTick),
      adjustInterval,
      resolveEndOnTick,
    ),
    calculateMinorTicks(getValue, addInterval, floor, addInterval, getValue),
    getScaleBreaksProcessor(
      getValue,
      getValue,
      (value, correction): ThemeValue => value + correction,
    ),
  );
}

const correctValueByIntervalLog = (
  post: Converter,
  getRound: (value: number) => (x: number) => number,
  getValue: Converter,
) => (
  value: number,
  interval: number,
): number => sign(value)
  * adjust(post(getRound(value)(adjust(getValue(value) / interval)) * interval));

function logarithmicGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  const base = options.logBase as number;
  const raise = raiseTo(base, options.allowNegatives, options.linearThreshold);
  const log = getLogValue(base, options.allowNegatives, options.linearThreshold);

  const absLog = logAbsValue(base);
  const absRaise = mathRaiseTo(base);

  const absFloor = (value: number): (x: number) => number => (value < 0 ? mathCeil : mathFloor);
  const absCeil = (value: number): (x: number) => number => (value < 0 ? mathFloor : mathCeil);

  const floor = correctValueByIntervalLog(absRaise, absFloor, absLog);
  const ceil = correctValueByIntervalLog(absRaise, absCeil, absLog);
  const ceilNumber = correctValueByInterval(getValue, mathCeil, getValue);

  return generator<number, number>(
    options,
    getBusinessDeltaLog(base, options.allowNegatives, options.linearThreshold),
    getCalculateTickIntervalLog(options.skipCalculationLimits),
    calculateMinorTickInterval,
    getTickIntervalByCustomTicks(log, getValue),
    getTickIntervalByCustomTicks(getValue, getValue),
    getValue,
    calculateTicks(
      addIntervalLog(log, raise),
      correctMinValueByEndOnTick(floor, ceil, resolveEndOnTickLog(base), options.endOnTick),
      getAdjustIntervalLog(options.skipCalculationLimits),
      resolveEndOnTickLog(base),
    ),
    calculateMinorTicks(
      (_, tick, prevTick, factor) => Math.max(Math.abs(tick), Math.abs(prevTick)) / factor,
      addInterval,
      floor,
      ceilNumber,
      ceil,
    ),
    getScaleBreaksProcessor(getValue, log, (value, correction) => raise(log(value) + correction)),
  );
}

function dateGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  function floor(value: Date, interval: ThemeValue): Date {
    const floorNumber = correctValueByInterval(getValue, mathFloor, getValue);
    let intervalObject = isString(interval)
      ? dateUtils.getDateIntervalByString(interval.toLowerCase())
      : interval;
    const divider = dateToMilliseconds(interval);

    if (intervalObject.days % 7 === 0 || interval.quarters) {
      intervalObject = adjustIntervalDateTime(divider);
    }

    const correctDateWithUnitBeginning = (v: Date): Date => dateUtils.correctDateWithUnitBeginning(
      v,
      intervalObject,
      null,
      options.firstDayOfWeek,
    );
    const floorAtStartDate = (v: Date): Date => new Date(
      mathFloor((v.getTime() - v.getTimezoneOffset() * MINUTE) / divider) * divider
          + v.getTimezoneOffset() * MINUTE,
    );

    value = correctDateWithUnitBeginning(value);

    if ('years' in intervalObject) {
      value.setFullYear(floorNumber(value.getFullYear(), intervalObject.years));
    } else if ('quarters' in intervalObject) {
      value = correctDateWithUnitBeginning(floorAtStartDate(value));
    } else if ('months' in intervalObject) {
      value.setMonth(floorNumber(value.getMonth(), intervalObject.months));
    } else if ('weeks' in intervalObject || 'days' in intervalObject) {
      value = correctDateWithUnitBeginning(floorAtStartDate(value));
    } else if ('hours' in intervalObject) {
      value.setHours(floorNumber(value.getHours(), intervalObject.hours));
    } else if ('minutes' in intervalObject) {
      value.setMinutes(floorNumber(value.getMinutes(), intervalObject.minutes));
    } else if ('seconds' in intervalObject) {
      value.setSeconds(floorNumber(value.getSeconds(), intervalObject.seconds));
    } else if ('milliseconds' in intervalObject) {
      value = floorAtStartDate(value);
    }

    return value;
  }

  function ceil(value: ThemeValue, interval: ThemeValue): ThemeValue {
    let newValue: ThemeValue = floor(value, interval);

    while (value - newValue > 0) {
      newValue = addIntervalDate(newValue, interval);
    }
    return newValue;
  }

  const calculateTickIntervalByCustomTicks = getTickIntervalByCustomTicks<Date, DateTickInterval>(
    getValue,
    dateUtils.convertMillisecondsToDateUnits,
  );

  return generator<Date, DateTickInterval>(
    options,
    getBusinessDelta,
    calculateTickIntervalDateTime,
    calculateMinorTickIntervalDateTime,
    calculateTickIntervalByCustomTicks,
    calculateTickIntervalByCustomTicks,
    dateToMilliseconds,
    calculateTicks(
      addIntervalDate,
      correctMinValueByEndOnTick(floor, ceil, resolveEndOnTickDate, options.endOnTick),
      adjustIntervalDateTime,
      resolveEndOnTickDate,
    ),
    calculateMinorTicks(getValue, addIntervalDate, floor, addIntervalDate, getValue),
    getScaleBreaksProcessor(
      dateToMilliseconds,
      getValue,
      (value, correction) => new Date(value.getTime() + correction),
    ),
  );
}

// eslint-disable-next-line import/no-mutable-exports -- description seam for tests
export let tickGenerator = function (options: TickGeneratorOptions): TicksGeneratorFunction {
  let result: TicksGeneratorFunction;

  if (options.rangeIsEmpty) {
    result = dummyGenerator(options);
  } else if (options.axisType === 'discrete') {
    result = discreteGenerator(options);
  } else if (options.axisType === 'logarithmic') {
    result = logarithmicGenerator(options);
  } else if (options.dataType === 'datetime') {
    result = dateGenerator(options);
  } else {
    result = numericGenerator(options);
  }

  return result;
};

/// #DEBUG
/* eslint-disable-next-line @typescript-eslint/naming-convention
  -- description seam setter for tests stubs */
export function DEBUG_set_tickGenerator(value: typeof tickGenerator): void {
  tickGenerator = value;
}
/// #ENDDEBUG
