/* eslint-disable func-names */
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
  ): { ticks: number[]; tickInterval: number } {
    let count = mathFloor(screenDelta / options.axisDivisionFactor);
    count = count < 1 ? 1 : count;
    const interval = screenDelta / count;

    return {
      ticks:
        interval > 0
          ? Array.from(new Array(count + 1), (_, i: number) => interval * i)
          : [],
      tickInterval: interval,
    };
  };
}

function discreteGenerator(options: TickGeneratorOptions): TicksGeneratorFunction {
  return function (data, screenDelta): TicksResult {
    const { categories } = getCategoriesInfo(
      data.categories as ThemeValue[],
      data.min,
      data.max,
    );

    return {
      ticks: categories,
      tickInterval: mathCeil((categories.length * options.axisDivisionFactor) / screenDelta),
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
  valueGetter: Converter<number, number>,
) => (value: number, interval: number): number => adjust(
  post(round(adjust(valueGetter(value) / interval)) * interval),
);

function correctMinValueByEndOnTick<TValue extends TickValue, TInterval>(
  floorFunc: Rounding<TValue, TInterval>,
  ceilFunc: Rounding<TValue, TInterval>,
  endOnTickResolver: EndOnTickResolver<TValue, TInterval>,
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
      || endOnTickResolver(value, floorTickValue, interval, businessViewInfo)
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
  businessViewInfo: BusinessViewInfo<number | DateTickInterval>,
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
    businessViewInfo.businessDelta > Number(businessViewInfo.interval)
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
  const getValueLog = getLogValue(base, allowNegatives, linearThreshold);
  return function (data, breaks): number {
    let spacing = 0;
    if (breaks) {
      spacing = breaks.reduce((prev, item) => prev + mathAbs(getValueLog(item.to / item.from)), 0);
    }
    return mathCeil(mathAbs(getValueLog(data.max) - getValueLog(data.min)) - spacing);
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
  let resultInterval = tickInterval;
  let adjustedMinInterval = minTickInterval;
  const interval = getIntervalByFactor(
    businessDelta,
    screenDelta,
    axisDivisionFactor,
    addTickCount,
  );
  let result = 1;
  const onlyIntegers = allowDecimals === false;

  if (!forceTickInterval || !resultInterval) {
    if (interval >= 1 || (!onlyIntegers && interval > 0)) {
      result = adjustInterval(interval, multipliers, onlyIntegers);
    }

    if (!resultInterval || (!forceTickInterval && resultInterval < result)) {
      resultInterval = result;
    }
  }

  if (!forceTickInterval && adjustedMinInterval) {
    adjustedMinInterval = adjustInterval(adjustedMinInterval, multipliers, onlyIntegers);
    if (adjustedMinInterval > resultInterval) {
      resultInterval = adjustedMinInterval;
    }
  }

  return resultInterval;
}

function adjustInterval(interval: number, multipliers?: number[], onlyIntegers?: boolean): number {
  let normalizedInterval = interval;
  const factor = getMultiplierFactor(normalizedInterval, -1);
  let result = 1;

  const intervalMultipliers = multipliers || NUMBER_MULTIPLIERS;

  if (normalizedInterval > 0) {
    normalizedInterval /= factor;
    result = intervalMultipliers
      .concat(intervalMultipliers[0] * 10)
      .map((m) => 10 * m)
      .reduce((r, m) => {
        if (factor === 0.1 && onlyIntegers && m === 25) {
          return r;
        }
        return r < normalizedInterval ? m : r;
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
    let resultInterval = tickInterval;
    let adjustedMinInterval = minTickInterval;
    const interval = getIntervalByFactor(businessDelta, screenDelta, axisDivisionFactor);
    let result = 0;
    const adjustLogInterval = getAdjustIntervalLog(skipCalculationLimits);

    if (!forceTickInterval || !resultInterval) {
      if (interval > 0) {
        result = adjustLogInterval(interval, multipliers);
      }

      if (!resultInterval || (!forceTickInterval && resultInterval < result)) {
        resultInterval = result;
      }
    }

    if (!forceTickInterval && adjustedMinInterval) {
      adjustedMinInterval = adjustLogInterval(adjustedMinInterval, multipliers);
      if (adjustedMinInterval > resultInterval) {
        resultInterval = adjustedMinInterval;
      }
    }

    return resultInterval;
  };
}

function getAdjustIntervalLog(
  skipCalculationLimits?: boolean,
): (interval: number, multipliers?: number[]) => number {
  return function (interval, multipliers): number {
    let factor = getMultiplierFactor(interval);

    const intervalMultipliers = multipliers || LOGARITHMIC_MULTIPLIERS;

    if (!skipCalculationLimits && factor < 1) {
      factor = 1;
    }
    return intervalMultipliers
      .concat(intervalMultipliers[0] * 10)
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
    let resultObject = r;
    if (!resultObject && interval <= convertDateUnitToMilliseconds(key as TimeInterval, m)) {
      resultObject = {};
      resultObject[`${key}s`] = m;
    }
    return resultObject;
  };
}

function yearsReducer(interval: number, factor: number): (r: ThemeValue, m: number) => ThemeValue {
  return function (r, m): ThemeValue {
    let resultObject = r;
    const years = factor * m;
    if (!resultObject && interval <= convertDateUnitToMilliseconds('year', years) && years !== 2.5) {
      resultObject = { years };
    }
    return resultObject;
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
  let resultInterval = tickInterval;
  let adjustedMinInterval = minTickInterval;
  if (!forceTickInterval || !resultInterval) {
    const result = adjustIntervalDateTime(
      getIntervalByFactor(businessDelta, screenDelta, axisDivisionFactor),
      multipliers,
      null,
      gapSize,
    );

    if (
      !resultInterval
      || (!forceTickInterval && dateToMilliseconds(resultInterval) <= dateToMilliseconds(result))
    ) {
      resultInterval = result;
    }
  }

  if (!forceTickInterval && adjustedMinInterval) {
    adjustedMinInterval = adjustIntervalDateTime(adjustedMinInterval, multipliers, null, gapSize);
    if (dateToMilliseconds(adjustedMinInterval) > dateToMilliseconds(resultInterval)) {
      resultInterval = adjustedMinInterval;
    }
  }

  return resultInterval;
}

function adjustIntervalDateTime(
  interval: number,
  multipliers?: ThemeValue,
  _?: ThemeValue,
  gapSize?: number,
): ThemeValue {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let result;

  const intervalMultipliers = multipliers || getDataTimeMultipliers(gapSize);

  for (const key of Object.keys(intervalMultipliers)) {
    result = intervalMultipliers[key].reduce(numbersReducer(interval, key), result);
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
  valueGetter: Converter<TValue | number, TickValue>,
  postProcess: Converter<number>,
): CustomTicksIntervalGetter<TValue, TInterval> {
  return (ticks): ThemeValue => (ticks
    ? postProcess(
      mathAbs(adjust(Number(valueGetter(ticks[1])) - Number(valueGetter(ticks[0])))),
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
  intervalAdder: IntervalAdder<TValue, TInterval>,
  breaks: TickBreak[],
  correctValue: Rounding<TValue, TInterval>,
): IntervalAdder<TValue, TInterval> {
  const breaksWithoutGaps = breaks.filter((b) => !b.gapSize);

  return function (value, interval, isNegative): TValue {
    let nextValue = value;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let breakSize;

    nextValue = intervalAdder(nextValue, interval, isNegative);

    if (!breaksWithoutGaps.every((item) => {
      if (
        nextValue >= intervalAdder(item.from, interval)
        && intervalAdder(nextValue, interval) < item.to
      ) {
        breakSize = item.to - item.from
          - 2 * (Number(intervalAdder(item.from, interval)) - item.from);
      }
      return !breakSize;
    })) {
      nextValue = correctValue(intervalAdder(nextValue, breakSize), interval);
    }
    return nextValue;
  };
}

function calculateTicks<TValue extends TickValue, TInterval>(
  intervalAdder: IntervalAdder<TValue, TInterval>,
  correctMinValue: MinValueCorrector<TValue, TInterval>,
  intervalAdjuster: IntervalAdjuster<TInterval>,
  endOnTickResolver: EndOnTickResolver<TValue, TInterval>,
): TicksCalculator<TValue, TInterval> {
  let addTickInterval = intervalAdder;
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
    let shouldEndOnTick = endOnTick;
    const correctTickValue = correctTickValueOnGapSize(addTickInterval, gaps);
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
      addTickInterval = addIntervalWithBreaks(addTickInterval, breaks, correctMinValue);
    }

    if (cur > max) {
      cur = correctMinValue(min, intervalAdjuster(businessDelta / 2), businessViewInfo);
      if (cur > max) {
        shouldEndOnTick = true;
        cur = correctMinValue(min, tickInterval, businessViewInfo, shouldEndOnTick);
      }
    }
    cur = correctTickValue(cur);

    // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
    let prev;
    while ((cur < max && cur !== prev) || (generateExtraTick && cur <= max)) {
      ticks.push(cur);
      prev = cur;
      cur = correctTickValue(addTickInterval(cur, tickInterval));
    }
    if (
      shouldEndOnTick
      || Number(cur) - Number(max) === 0
      || (
        !isDefined(shouldEndOnTick)
        && endOnTickResolver(max, cur, tickInterval, businessViewInfo)
      )
    ) {
      ticks.push(cur);
    }
    return ticks;
  };
}

function calculateMinorTicks<TValue extends TickValue, TInterval>(
  updateTickInterval: MinorTickIntervalUpdater<TValue, TInterval>,
  intervalAdder: IntervalAdder<TValue, TInterval>,
  correctMinValue: MinorValueCorrector<TValue, TInterval>,
  correctTickValue: Rounding<TValue, TInterval>,
  ceil: MinorValueCorrector<TValue, TInterval>,
): MinorTicksCalculator<TValue, TInterval> {
  let addTickInterval = intervalAdder;
  return function (
    min,
    max,
    majorTicks,
    minorTickInterval,
    tickInterval,
    breaks,
    maxCount,
  ): TValue[] {
    let currentMinorInterval = minorTickInterval;
    const factor = Number(tickInterval) / Number(currentMinorInterval);
    const lastMajor = majorTicks[majorTicks.length - 1];
    const firstMajor = majorTicks[0];
    let tickBalance = Number(maxCount) - 1;

    if (breaks?.length) {
      addTickInterval = addIntervalWithBreaks(addTickInterval, breaks, correctMinValue);
    }

    currentMinorInterval = updateTickInterval(currentMinorInterval, firstMajor, firstMajor, factor);

    if (currentMinorInterval === 0) {
      return [];
    }

    // min to first tick
    let cur = correctTickValue(correctMinValue(min, tickInterval, min), currentMinorInterval);
    currentMinorInterval = updateTickInterval(currentMinorInterval, firstMajor, cur, factor);
    let ticks: TValue[] = [];

    while (cur < firstMajor && (!tickBalance || tickBalance > 0)) {
      if (cur >= min) {
        ticks.push(cur);
      }
      tickBalance -= 1;
      cur = addTickInterval(cur, currentMinorInterval);
    }

    // between ticks
    const middleTicks = majorTicks.reduce((r: MinorTicksState<TValue>, tick) => {
      tickBalance = Number(maxCount) - 1;
      if (r.prevTick === null) {
        r.prevTick = tick;
        return r;
      }

      currentMinorInterval = updateTickInterval(currentMinorInterval, tick, r.prevTick, factor);
      let middleTick = correctTickValue(r.prevTick, currentMinorInterval);
      while (middleTick < tick && (!tickBalance || tickBalance > 0)) {
        if (middleTick !== r.prevTick) {
          r.minors.push(middleTick);
        }
        tickBalance -= 1;
        middleTick = addTickInterval(middleTick, currentMinorInterval);
      }

      r.prevTick = tick;
      return r;
    }, { prevTick: null, minors: [] });

    ticks = ticks.concat(middleTicks.minors);

    // last tick to max
    const maxValue = ceil(max, tickInterval, min);
    currentMinorInterval = updateTickInterval(currentMinorInterval, maxValue, maxValue, factor);
    cur = correctTickValue(lastMajor, currentMinorInterval);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
    let prev;
    while (cur < max && cur !== prev) {
      ticks.push(cur);
      prev = cur;
      cur = addTickInterval(cur, currentMinorInterval);
    }

    if ((Number(lastMajor) - Number(max)) !== 0 && (Number(cur) - Number(max) === 0)) {
      ticks.push(cur);
    }

    return ticks;
  };
}

function filterTicks<TValue>(ticks: TValue[], breaks: TickBreak[]): TValue[] {
  if (breaks.length) {
    const result = breaks.reduce((acc: [TValue[], number], b): [TValue[], number] => {
      const tmpTicks: TValue[] = [];
      let i = acc[1];
      for (; i < ticks.length; i += 1) {
        const tickValue = ticks[i];

        if (tickValue < b.from) {
          tmpTicks.push(tickValue);
        }
        if (tickValue >= b.to) {
          break;
        }
      }
      return [acc[0].concat(tmpTicks), i];
    }, [[], 0]);

    return result[0].concat(ticks.slice(result[1]));
  }
  return ticks;
}

function correctTickValueOnGapSize<TValue, TInterval>(
  intervalAdder: IntervalAdder<TValue, TInterval>,
  breaks: TickBreak[],
): Converter<TValue, TValue> {
  return function (value): TValue {
    let nextValue = value;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let gapSize;

    if (!breaks.every((item) => {
      if (nextValue >= item.from && nextValue < item.to) {
        gapSize = item.gapSize;
      }
      return !gapSize;
    })) {
      nextValue = intervalAdder(nextValue, gapSize);
    }

    return nextValue;
  };
}

function generator<TValue extends TickValue, TInterval>(
  options: TickGeneratorOptions,
  businessDeltaGetter: BusinessDeltaGetter<TValue>,
  tickIntervalCalculator: TickIntervalCalculator<TInterval>,
  minorTickIntervalCalculator: MinorTickIntervalCalculator<TInterval>,
  getMajorTickIntervalByCustomTicks: CustomTicksIntervalGetter<TValue, TInterval>,
  getMinorTickIntervalByCustomTicks: CustomTicksIntervalGetter<TValue, TInterval>,
  convertTickInterval: Converter<TInterval, number>,
  ticksCalculator: TicksCalculator<TValue, TInterval>,
  minorTicksCalculator: MinorTicksCalculator<TValue, TInterval>,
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
    let correctedInterval = tickInterval;
    if (correctedInterval && businessDelta / convertTickInterval(correctedInterval) >= limit + 1) {
      options.incidentOccurred('W2003');
      correctedInterval = undefined;
    }
    return correctedInterval;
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
    let majorTickInterval = tickInterval;
    let processedBreaks = breaks;
    if (customTicks.majors) {
      ticks.breaks = processedBreaks;
      return ticks;
    }

    const gaps = processedBreaks.filter((b) => b.gapSize);

    majorTickInterval = options.skipCalculationLimits
      ? majorTickInterval
      : correctUserTickInterval(majorTickInterval, businessDelta, screenDelta);
    majorTickInterval = tickIntervalCalculator(
      businessDelta,
      screenDelta,
      majorTickInterval,
      forceTickInterval,
      options.axisDivisionFactor,
      options.numberMultipliers,
      options.allowDecimals,
      processedBreaks.length,
      // eslint-disable-next-line @typescript-eslint/prefer-optional-chain
      gaps[0] && gaps[0].gapSize.days,
      options.minTickInterval,
    );

    if (!options.skipTickGeneration) {
      let majorTicks: TValue[] = ticksCalculator(
        data,
        majorTickInterval,
        options.endOnTick,
        gaps,
        processedBreaks,
        businessDelta,
        screenDelta,
        options.axisDivisionFactor,
        options.generateExtraTick,
      );

      processedBreaks = processScaleBreaks(processedBreaks, majorTicks, majorTickInterval);

      majorTicks = filterTicks(majorTicks, processedBreaks);
      ticks.breaks = processedBreaks;

      ticks.ticks = ticks.ticks.concat(majorTicks);
    }
    ticks.tickInterval = majorTickInterval;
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
    let minorInterval = minorTickInterval;
    let minorCount = minorTickCount;
    if (!options.calculateMinors) {
      return ticks;
    }
    if (customTicks.minors) {
      return ticks;
    }

    const minorBusinessDelta = convertTickInterval(ticks.tickInterval);
    const minorScreenDelta = (screenDelta * minorBusinessDelta) / businessDelta;
    const { breaks } = ticks as { breaks: TickBreak[] };

    if (!minorInterval && minorCount) {
      minorInterval = getMinorTickIntervalByCustomTicks([
        minorBusinessDelta / (minorCount + 1),
        (minorBusinessDelta / (minorCount + 1)) * 2,
      ]);
    } else {
      minorCount = undefined;
    }

    minorInterval = correctUserTickInterval(
      minorInterval,
      minorBusinessDelta,
      minorScreenDelta,
    );

    minorInterval = minorTickIntervalCalculator(
      minorBusinessDelta,
      minorScreenDelta,
      minorInterval,
      options.minorAxisDivisionFactor,
    );
    ticks.minorTicks = filterTicks(
      ticks.minorTicks.concat(
        minorTicksCalculator(
          data.min,
          data.max,
          ticks.ticks,
          minorInterval,
          ticks.tickInterval,
          breaks,
          minorCount,
        ),
      ),
      breaks,
    );
    ticks.minorTickInterval = minorInterval;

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
    const customTicksOptions = customTicks || {};

    const businessDelta = businessDeltaGetter(data, breaks);
    let result = processCustomTicks(customTicksOptions);

    if (!isNaN(businessDelta)) {
      if (businessDelta === 0 && !customTicksOptions.majors) {
        result.ticks = [data.min];
      } else {
        result = generateMajorTicks(
          result,
          data,
          businessDelta,
          screenDelta,
          tickInterval,
          forceTickInterval,
          customTicksOptions,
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
            customTicksOptions,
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
  valueGetter: Converter,
): ThemeValue {
  let baseTick = tick;
  if (
    !isDefined(baseTick)
    || mathAbs(valueGetter(breakValue) - valueGetter(baseTick)) / interval > 0.25
  ) {
    if (
      isDefined(insideTick)
      && mathAbs(valueGetter(insideTick) - valueGetter(baseTick)) / interval < 2
    ) {
      baseTick = insideTick;
    } else if (!isDefined(baseTick)) {
      baseTick = breakValue;
    }
  }

  return baseTick;
}

function getScaleBreaksProcessor(
  convertTickInterval: Converter,
  valueGetter: Converter,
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
          valueGetter,
        ),
        correction,
      );

      breakTicks = ticks.filter((tick) => tick >= b.to);
      const to = addCorrection(
        getBaseTick(
          b.to,
          ([] as ThemeValue[]).concat(breakTicks[0], ticks[ticks.length - breakTicks.length - 1]),
          interval,
          valueGetter,
        ),
        -correction,
      );

      if (valueGetter(to) - valueGetter(from) < interval && !b.gapSize) {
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
  valueGetter: Converter,
) => (
  value: number,
  interval: number,
): number => sign(value)
  * adjust(post(getRound(value)(adjust(valueGetter(value) / interval)) * interval));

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
    let flooredValue = value;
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

    flooredValue = correctDateWithUnitBeginning(flooredValue);

    if ('years' in intervalObject) {
      flooredValue.setFullYear(floorNumber(flooredValue.getFullYear(), intervalObject.years));
    } else if ('quarters' in intervalObject) {
      flooredValue = correctDateWithUnitBeginning(floorAtStartDate(flooredValue));
    } else if ('months' in intervalObject) {
      flooredValue.setMonth(floorNumber(flooredValue.getMonth(), intervalObject.months));
    } else if ('weeks' in intervalObject || 'days' in intervalObject) {
      flooredValue = correctDateWithUnitBeginning(floorAtStartDate(flooredValue));
    } else if ('hours' in intervalObject) {
      flooredValue.setHours(floorNumber(flooredValue.getHours(), intervalObject.hours));
    } else if ('minutes' in intervalObject) {
      flooredValue.setMinutes(floorNumber(flooredValue.getMinutes(), intervalObject.minutes));
    } else if ('seconds' in intervalObject) {
      flooredValue.setSeconds(floorNumber(flooredValue.getSeconds(), intervalObject.seconds));
    } else if ('milliseconds' in intervalObject) {
      flooredValue = floorAtStartDate(flooredValue);
    }

    return flooredValue;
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

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let tickGenerator = function (options: TickGeneratorOptions): TicksGeneratorFunction {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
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
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_tickGenerator(value: typeof tickGenerator): void {
  tickGenerator = value;
}
/// #ENDDEBUG
