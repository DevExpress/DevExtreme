/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable func-names */

import type { ChartsColor, Font, VisualRange } from '@js/common/charts';
import type { Properties as ChartProperties } from '@js/viz/chart';
import Color from '@ts/color';
import { noop } from '@ts/core/utils/common';
import { dateUtils } from '@ts/core/utils/date';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { adjust, sign as mathSign } from '@ts/core/utils/math';
import {
  isDefined, isExponential, isFunction, isNumeric, isString,
} from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes } from '@ts/viz/core/renderers/renderer';
import type {
  BBox, Bounds, Canvas, Coords,
} from '@ts/viz/core/types';
import type { RangeInstance } from '@ts/viz/translators/range';

const {
  PI,
  LN10,
  abs,
  log,
  floor,
  ceil,
  sqrt,
  atan2,
} = Math;
const { dateToMilliseconds } = dateUtils;

const MAX_PIXEL_COUNT = 1E10;
const PI_DIV_180 = PI / 180;

let numDefsSvgElements = 1;

export const PANE_PADDING = 10;

export const getLog = function (value: number, base: number): number {
  if (!value) {
    return NaN;
  }
  return log(value) / log(base);
};

export const getAdjustedLog10 = function (value: number): number {
  return adjust(getLog(value, 10));
};

export const raiseTo = function (power: number, base: number): number {
  return base ** power;
};

//  Translates angle to [0, 360)
//  Expects number, no validation
export const normalizeAngle = function (angle: number): number {
  return ((angle % 360) + 360) % 360;
};

//  Maps angle in trigonometric space to angle in 'renderer' space
//  Expects numbers, no validation
export const convertAngleToRendererSpace = function (angle: number): number {
  return 90 - angle;
};

//  Maps angle in degrees to angle in radians
//  Expects number, no validation
export const degreesToRadians = function (value: number): number {
  return (PI * value) / 180;
};

//  Calculates sin and cos for <angle> in degrees
//  Expects number, no validation
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let getCosAndSin = function (angle: number): { cos: number; sin: number } {
  const angleInRadians = degreesToRadians(angle);
  return { cos: Math.cos(angleInRadians), sin: Math.sin(angleInRadians) };
};

//  Because Math.log(1000) / Math.LN10 < 3 though it is exactly 3
//  Same happens for 1E6, 1E9, 1E12, 1E13, 1E15, ...
const DECIMAL_ORDER_THRESHOLD = 1E-14;
//    ____________________
//   /       2          2
// \/ (y2-y1)  + (x2-x1)
export const getDistance = function (x1: number, y1: number, x2: number, y2: number): number {
  const diffX = x2 - x1;
  const diffY = y2 - y1;
  return sqrt(diffY * diffY + diffX * diffX);
};

export const getDecimalOrder = function (number: number): number {
  let n = abs(number);
  if (!isNaN(n)) {
    if (n > 0) {
      n = log(n) / LN10;
      const cn: number = ceil(n);
      return cn - n < DECIMAL_ORDER_THRESHOLD ? cn : floor(n);
    }
    return 0;
  }
  return NaN;
};

export const getAppropriateFormat = function (
  start: number,
  end: number,
  count: number,
): { type: string; precision: number } | null {
  const order = Math.max(getDecimalOrder(start), getDecimalOrder(end));
  let precision = -getDecimalOrder(abs(end - start) / count);
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let format: string;

  if (!isNaN(order) && !isNaN(precision)) {
    if (abs(order) <= 4) {
      format = 'fixedPoint';
      if (precision < 0) {
        precision = 0;
      }
      if (precision > 4) {
        precision = 4;
      }
    } else {
      format = 'exponential';
      precision += order - 1;
      if (precision > 3) {
        precision = 3;
      }
    }
    return { type: format, precision };
  }
  return null;
};
export const roundValue = function (value: number, precision: number): number | undefined {
  let roundPrecision = precision;
  if (roundPrecision > 20) {
    roundPrecision = 20;
  }
  if (isNumeric(value)) {
    if (isExponential(value)) {
      return Number(value.toExponential(roundPrecision));
    }
    return Number(value.toFixed(roundPrecision));
  }

  return undefined;
};

export const getPower = function (value: number): string {
  return value.toExponential().split('e')[1];
};

type SeriesTemplate = NonNullable<ChartProperties['seriesTemplate']> & { nameField: string };

interface TemplateSeries {
  name: ThemeValue;
  nameFieldValue: ThemeValue;
}

type ScaleValue = NonNullable<VisualRange['startValue']>;

interface CategoriesInfo {
  categories: ScaleValue[];
  start?: ScaleValue;
  end?: ScaleValue;
  inverted?: boolean;
}

export interface Pane {
  height: number;
  unit: number;
  canvas?: Canvas;
}

export interface MarginOptions {
  checkInterval?: boolean;
  size?: number;
  percentStick?: boolean;
  sizePointNormalState?: number;
  processBubbleSize?: boolean;
}

type IsAny<T> = 0 extends 1 & T ? true : false;

/* eslint-disable-next-line @typescript-eslint/no-explicit-any --
   an untyped array gives untyped items */
type Item<TArray> = IsAny<TArray> extends true ? any
  : TArray extends ArrayLike<infer TItem> ? TItem : never;

export function map<TArray extends ArrayLike<unknown>, TResult>(
  array: TArray,
  callback: (item: Item<TArray>, index: number) => TResult | null,
): TResult[];
export function map<TResult>(
  array: ArrayLike<unknown>,
  callback: (item: unknown, index: number) => TResult | null,
): TResult[] {
  let i = 0;
  const len = array.length;
  const result: TResult[] = [];

  while (i < len) {
    const value = callback(array[i], i);
    if (value !== null) {
      result.push(value);
    }
    i += 1;
  }
  return result;
}

function selectByKeys(object: Record<string, number>, keys: string[]): number[] {
  return map(keys, (key) => (object[key] ? object[key] : null));
}

function decreaseFields(
  object: Record<string, number>,
  keys: string[],
  eachDecrease: number,
  decrease: number,
): number {
  let dec = decrease;
  each(keys, (_, key) => {
    if (object[key]) {
      object[key] -= eachDecrease;
      dec -= eachDecrease;
    }
  });
  return dec;
}

export function normalizeEnum(value: unknown): string {
  return String(value).toLowerCase();
}

export function setCanvasValues<T extends Canvas | null | undefined>(canvas: T): T {
  if (canvas) {
    canvas.originalTop = canvas.top;
    canvas.originalBottom = canvas.bottom;
    canvas.originalLeft = canvas.left;
    canvas.originalRight = canvas.right;
  }
  return canvas;
}

function normalizeBBoxField(value: number): number {
  return -MAX_PIXEL_COUNT < value && value < +MAX_PIXEL_COUNT ? value : 0;
}

export function normalizeBBox(bBox: BBox): BBox {
  const xl = normalizeBBoxField(floor(bBox.x));
  const yt = normalizeBBoxField(floor(bBox.y));
  const xr = normalizeBBoxField(ceil(bBox.width + bBox.x));
  const yb = normalizeBBoxField(ceil(bBox.height + bBox.y));
  const result: BBox = {
    x: xl,
    y: yt,
    width: xr - xl,
    height: yb - yt,
  };
  result.isEmpty = !result.x && !result.y && !result.width && !result.height;
  return result;
}

// Angle is expected to be from right-handed cartesian (not svg) space - positive is
// counterclockwise
export function rotateBBox(bBox: BBox, center: number[], angle: number): BBox {
  const cos = Number(Math.cos(angle * PI_DIV_180).toFixed(3));
  const sin = Number(Math.sin(angle * PI_DIV_180).toFixed(3));
  const w2 = bBox.width / 2;
  const h2 = bBox.height / 2;
  const centerX = bBox.x + w2;
  const centerY = bBox.y + h2;
  const rotatedW2 = abs(w2 * cos) + abs(h2 * sin);
  const rotatedH2 = abs(w2 * sin) + abs(h2 * cos);
  // Note that the following slightly differs from theoretical formula:
  // x' = x * cos - y * sin, y' = x * sin + y * cos
  // That is because in svg y goes down (not up) - so sign of sin is reverted
  // x' = x * cos + y * sin, y' = -x * sin + y * cos
  const rotatedCenterX = center[0] + (centerX - center[0]) * cos + (centerY - center[1]) * sin;
  const rotatedCenterY = center[1] - (centerX - center[0]) * sin + (centerY - center[1]) * cos;
  return normalizeBBox({
    x: rotatedCenterX - rotatedW2,
    y: rotatedCenterY - rotatedH2,
    width: 2 * rotatedW2,
    height: 2 * rotatedH2,
  });
}

export const decreaseGaps = function (
  object: Record<string, number>,
  keys: string[],
  decrease: number,
): number {
  let remainingDecrease = decrease;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let arrayGaps: number[];
  do {
    arrayGaps = selectByKeys(object, keys);
    arrayGaps.push(ceil(remainingDecrease / arrayGaps.length));
    remainingDecrease = decreaseFields(
      object,
      keys,
      Math.min(...arrayGaps),
      remainingDecrease,
    );
  } while (remainingDecrease > 0 && arrayGaps.length > 1);
  return remainingDecrease;
};

export const parseScalar = function <T>(value: T | undefined, defaultValue?: T): T | undefined {
  return value !== undefined ? value : defaultValue;
};

export const enumParser = function <T extends string>(
  values: T[],
): <D = undefined>(value: unknown, defaultValue?: D) => T | D {
  const stored: Partial<Record<string, number>> = {};
  for (let i = 0, ii = values.length; i < ii; i += 1) {
    stored[normalizeEnum(values[i])] = 1;
  }
  return function <D = undefined>(value: unknown, defaultValue?: D): T | D {
    const normalizedValue = normalizeEnum(value);
    return stored[normalizedValue] ? normalizedValue as T : defaultValue as D;
  };
};

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let patchFontOptions = function (options?: Font | null): SvgAttributes {
  const fontOptions: SvgAttributes = {};
  each(options || {}, (key: string, value: ThemeValue) => {
    let styleKey = key;
    let styleValue = value;
    if (/^(cursor)$/i.test(styleKey)) {
      // TODO check other properties, add tests
    } else if (styleKey === 'opacity') {
      styleValue = null;
    } else if (styleKey === 'color') {
      styleKey = 'fill';
      if ('opacity' in (options as Font)) {
        const color = new Color(styleValue);
        styleValue = `rgba(${color.r},${color.g},${color.b},${(options as Font).opacity})`;
      }
    } else {
      styleKey = `font-${styleKey}`;
    }
    fontOptions[styleKey] = styleValue;
  });
  return fontOptions;
};

export function convertPolarToXY(
  centerCoords: Coords,
  startAngle: number,
  angle: number | undefined,
  radius: number,
): Coords {
  const shiftAngle = 90;
  const normalizedRadius = radius > 0 ? radius : 0;

  const pointAngle = isDefined(angle) ? angle + startAngle - shiftAngle : 0;
  const cosSin = getCosAndSin(pointAngle);

  return {
    x: Math.round(centerCoords.x + normalizedRadius * cosSin.cos),
    y: Math.round(centerCoords.y + normalizedRadius * cosSin.sin),
  };
}

export const convertXYToPolar = function (
  centerCoords: Coords,
  x: number,
  y: number,
): { phi: number; r: number } {
  const radius = getDistance(centerCoords.x, centerCoords.y, x, y);
  const angle = atan2(y - centerCoords.y, x - centerCoords.x);

  return { phi: Math.round(normalizeAngle((angle * 180) / PI)), r: Math.round(radius) };
};

export const processSeriesTemplate = function (
  seriesTemplate: SeriesTemplate,
  items: Record<string, ThemeValue>[] | null | undefined,
): ThemeValue[] {
  const customizeSeries = isFunction(seriesTemplate.customizeSeries)
    ? seriesTemplate.customizeSeries
    : noop;
  const { nameField } = seriesTemplate;
  const generatedSeries: Record<PropertyKey, TemplateSeries> = {};
  const seriesOrder: PropertyKey[] = [];
  let i = 0;

  const templateItems = items || [];
  for (let { length } = templateItems; i < length; i += 1) {
    const data: Record<string, ThemeValue> = templateItems[i];
    if (nameField in data) {
      let series: TemplateSeries | undefined = generatedSeries[data[nameField]];
      if (!series) {
        series = {
          name: data[nameField],
          nameFieldValue: data[nameField],
        };
        generatedSeries[data[nameField]] = series;
        seriesOrder.push(series.name);
      }
    }
  }
  return map(seriesOrder, (orderedName): ThemeValue => {
    const group = generatedSeries[orderedName];
    return extend(group, customizeSeries.call(null, group.name));
  });
};

export const getCategoriesInfo = function (
  categories: ScaleValue[],
  startValue: ScaleValue | undefined,
  endValue: ScaleValue | undefined,
): CategoriesInfo {
  if (categories.length === 0) {
    return { categories: [] };
  }
  const start = isDefined(startValue) ? startValue : categories[0];
  const end = isDefined(endValue) ? endValue : categories[categories.length - 1];

  const categoriesValue = map(categories, (category): string | number => category?.valueOf());
  let indexStartValue = categoriesValue.indexOf(start.valueOf());
  let indexEndValue = categoriesValue.indexOf(end.valueOf());
  let inverted = false;

  if (indexStartValue < 0) {
    indexStartValue = 0;
  }
  if (indexEndValue < 0) {
    indexEndValue = categories.length - 1;
  }
  if (indexEndValue < indexStartValue) {
    const swapBuf: number = indexEndValue;
    indexEndValue = indexStartValue;
    indexStartValue = swapBuf;
    inverted = true;
  }

  const visibleCategories = categories.slice(indexStartValue, indexEndValue + 1);
  const lastIdx = visibleCategories.length - 1;
  return {
    categories: visibleCategories,
    start: visibleCategories[inverted ? lastIdx : 0],
    end: visibleCategories[inverted ? 0 : lastIdx],
    inverted,
  };
};

export function isRelativeHeightPane(pane: Pane): boolean { return !(pane.unit % 2); }

export function normalizePanesHeight(panes: ThemeValue[]): void {
  panes.forEach((pane) => {
    const { height } = pane;
    let unit = 0;
    let parsedHeight = parseFloat(height) || undefined;

    if ((isString(height) && height.includes('px'))
    || (isNumeric(height) && height > 1)) {
      parsedHeight = Math.round(Number(parsedHeight));
      unit = 1;
    }

    if (!unit && parsedHeight) {
      if (isString(height) && height.includes('%')) {
        parsedHeight /= 100;
        unit = 2;
      } else if (parsedHeight < 0) {
        parsedHeight = parsedHeight < -1 ? 1 : abs(parsedHeight);
      }
    }

    pane.height = parsedHeight;
    pane.unit = unit;
  });
  const relativeHeightPanes: Pane[] = panes.filter(isRelativeHeightPane);
  const weightSum = relativeHeightPanes.reduce((prev, next) => prev + (next.height || 0), 0);
  const weightHeightCount = relativeHeightPanes.length;
  const emptyHeightPanes = relativeHeightPanes.filter((pane) => !pane.height);
  const emptyHeightCount = emptyHeightPanes.length;

  if (weightSum < 1 && emptyHeightCount) {
    emptyHeightPanes.forEach((pane) => {
      pane.height = (1 - weightSum) / emptyHeightCount;
    });
  } else if (
    weightSum > 1
    || (weightSum < 1 && !emptyHeightCount)
    || (weightSum === 1 && emptyHeightCount)
  ) {
    if (emptyHeightCount) {
      const weightForEmpty = weightSum / weightHeightCount;
      const emptyWeightSum = emptyHeightCount * weightForEmpty;
      relativeHeightPanes
        .filter((pane) => pane.height)
        .forEach((pane) => {
          pane.height *= (weightSum - emptyWeightSum) / weightSum;
        });
      emptyHeightPanes.forEach((pane) => {
        pane.height = weightForEmpty;
      });
    }
    relativeHeightPanes.forEach((pane) => {
      pane.height *= 1 / weightSum;
    });
  }
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let updatePanesCanvases = function (panes: Pane[], canvas: Canvas, rotated: boolean): void {
  let distributedSpace = 0;
  const padding = PANE_PADDING;
  const paneSpace = rotated
    ? canvas.width - canvas.left - canvas.right
    : canvas.height - canvas.top - canvas.bottom;
  const totalCustomSpace = panes.reduce(
    (prev, cur) => prev + (!isRelativeHeightPane(cur) ? cur.height : 0),
    0,
  );
  const usefulSpace = paneSpace - padding * (panes.length - 1) - totalCustomSpace;
  const startName = rotated ? 'left' : 'top';
  const endName = rotated ? 'right' : 'bottom';

  panes.forEach((pane) => {
    const calcLength = !isRelativeHeightPane(pane)
      ? pane.height
      : Math.round(pane.height * usefulSpace);
    pane.canvas = pane.canvas || {} as Canvas;
    extend(pane.canvas, canvas);
    pane.canvas[startName] = canvas[startName] + distributedSpace;
    pane.canvas[endName] = canvas[endName] + (paneSpace - calcLength - distributedSpace);

    distributedSpace = distributedSpace + calcLength + padding;
    setCanvasValues(pane.canvas);
  });
};

export const unique = function (array: ThemeValue[]): ThemeValue[] {
  const values: Record<PropertyKey, boolean> = {};
  return map(array, (item): ThemeValue => {
    const result = !values[item] ? item : null;
    values[item] = true;
    return result;
  });
};

export const getVerticallyShiftedAngularCoords = function (
  bBox: BBox,
  dy: number,
  center: Coords,
): Coords {
  // TODO: Use center instead of left top corner - that is more correct and allows to get rid of
  // "isPositive"
  //   horizontalOffset1 = bBox.x + bBox.width / 2 - center.x
  //   horizontalOffset2 = bBox.y + bBox.height / 2 - center.y
  //   verticalOffset2 = newCoord.y + bBox.height / 2 - center.y
  const isPositive = bBox.x + bBox.width / 2 >= center.x;
  const horizontalOffset1 = (isPositive ? bBox.x : bBox.x + bBox.width) - center.x;
  const verticalOffset1 = bBox.y - center.y;
  const verticalOffset2 = verticalOffset1 + dy;
  const horizontalOffset2 = Math.round(
    sqrt(
      horizontalOffset1 * horizontalOffset1
        + verticalOffset1 * verticalOffset1
        - verticalOffset2 * verticalOffset2,
    ),
  );
  const dx = (isPositive ? +horizontalOffset2 : -horizontalOffset2) || horizontalOffset1;
  return { x: center.x + (isPositive ? dx : dx - bBox.width), y: bBox.y + dy };
};

export function mergeMarginOptions(opt1: MarginOptions, opt2: MarginOptions): MarginOptions {
  return {
    checkInterval: opt1.checkInterval || opt2.checkInterval,
    size: Math.max(opt1.size || 0, opt2.size || 0),
    percentStick: opt1.percentStick || opt2.percentStick,
    sizePointNormalState: Math.max(opt1.sizePointNormalState || 0, opt2.sizePointNormalState || 0),
  };
}

export function getVizRangeObject(value: ThemeValue[]): VisualRangeObject<ThemeValue>;
export function getVizRangeObject(value?: VisualRange | null): VisualRange;
export function getVizRangeObject(value?: VisualRange | ThemeValue[] | null): VisualRange {
  if (Array.isArray(value)) {
    return { startValue: value[0], endValue: value[1] };
  }
  return value || {};
}

export function normalizeArcParams(
  x: number,
  y: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
): ArcParams {
  let start = startAngle;
  let end = endAngle;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let isCircle: boolean | undefined;
  let noArc = true;
  const angleDiff = Number(roundValue(end, 3)) - Number(roundValue(start, 3));
  if (angleDiff) {
    if ((abs(angleDiff) % 360) === 0) {
      start = 0;
      end = 360;
      isCircle = true;
      end -= 0.01;
    }

    if (start > 360) {
      start %= 360;
    }

    if (end > 360) {
      end %= 360;
    }

    if (start > end) {
      start -= 360;
    }
    noArc = false;
  }

  start *= PI_DIV_180;
  end *= PI_DIV_180;

  return [
    x,
    y,
    Math.min(outerRadius, innerRadius),
    Math.max(outerRadius, innerRadius),
    Math.cos(start),
    Math.sin(start),
    Math.cos(end),
    Math.sin(end),
    isCircle,
    floor(abs(end - start) / PI) % 2 ? '1' : '0',
    noArc,
  ];
}

interface VisualRangeObject<T> {
  startValue: T;
  endValue: T;
}

export type ArcParams = [
  x: number,
  y: number,
  innerRadius: number,
  outerRadius: number,
  startAngleCos: number,
  startAngleSin: number,
  endAngleCos: number,
  endAngleSin: number,
  isCircle: boolean | undefined,
  longFlag: string,
  noArc: boolean,
];

export function convertVisualRangeObject<T>(visualRange: VisualRangeObject<T>): T[];
export function convertVisualRangeObject<T>(
  visualRange: VisualRangeObject<T>,
  convertToVisualRange: boolean,
): T[] | VisualRangeObject<T>;
export function convertVisualRangeObject(
  visualRange: VisualRangeObject<unknown>,
  convertToVisualRange?: boolean,
): unknown[] | VisualRangeObject<unknown> {
  if (convertToVisualRange) {
    return visualRange;
  }
  return [visualRange.startValue, visualRange.endValue];
}

export function getLogExt(
  value: number,
  base: number,
  allowNegatives = false,
  linearThreshold?: number,
): number {
  if (!allowNegatives) {
    return getLog(value, base);
  }
  if (value === 0) {
    return 0;
  }
  const transformValue = getLog(abs(value), base) - ((linearThreshold as number) - 1);
  if (transformValue < 0) {
    return 0;
  }
  return adjust(
    mathSign(value) * transformValue,
    Number((base ** ((linearThreshold as number) - 1)).toFixed(abs(linearThreshold as number))),
  );
}

export function raiseToExt(
  value: number,
  base: number,
  allowNegatives = false,
  linearThreshold?: number,
): number {
  if (!allowNegatives) {
    return raiseTo(value, base);
  }

  if (value === 0) {
    return 0;
  }

  const transformValue = raiseTo(abs(value) + ((linearThreshold as number) - 1), base);

  if (transformValue < 0) {
    return 0;
  }

  return adjust(
    mathSign(value) * transformValue,
    Number((base ** (linearThreshold as number)).toFixed(abs(linearThreshold as number))),
  );
}

export function getAddFunction(
  range: Pick<RangeInstance, 'dataType' | 'axisType' | 'base'>,
  correctZeroLevel: boolean,
): (rangeValue: ThemeValue, marginValue: number, sign?: number) => Date | number {
  // T170398
  if (range.dataType === 'datetime') {
    return function (rangeValue: Date, marginValue: number, sign = 1): Date {
      return new Date(rangeValue.getTime() + sign * marginValue);
    };
  }

  if (range.axisType === 'logarithmic') {
    return function (rangeValue: number, marginValue: number, sign = 1): number {
      const logValue = getLogExt(rangeValue, range.base as number) + sign * marginValue;
      return raiseToExt(logValue, range.base as number);
    };
  }

  return function (rangeValue: number, marginValue: number, sign = 1): number {
    const newValue = rangeValue + sign * marginValue;
    return correctZeroLevel && newValue * rangeValue <= 0 ? 0 : newValue;
  };
}

export function adjustVisualRange(
  options: Pick<RangeInstance, 'dataType' | 'axisType' | 'base'>,
  visualRange: VisualRange,
  wholeRange: Pick<RangeInstance, 'min' | 'max' | 'categories'>,
  dataRange?: Pick<RangeInstance, 'min' | 'max' | 'categories'>,
): VisualRangeObject<ThemeValue> {
  const minDefined = isDefined(visualRange.startValue);
  const maxDefined = isDefined(visualRange.endValue);
  const nonDiscrete = options.axisType !== 'discrete';

  const range = dataRange || wholeRange;

  const add = getAddFunction(options, false);

  let min = minDefined ? visualRange.startValue : range.min;
  let max = maxDefined ? visualRange.endValue : range.max;
  let rangeLength: ThemeValue = visualRange.length;
  const { categories } = range as { categories: ThemeValue[] };

  if (nonDiscrete && !isDefined(min) && !isDefined(max)) {
    return {
      startValue: min,
      endValue: max,
    };
  }

  if (isDefined(rangeLength) && nonDiscrete) {
    if (options.dataType === 'datetime' && !isNumeric(rangeLength)) {
      rangeLength = dateToMilliseconds(rangeLength);
    }

    if ((maxDefined && !minDefined) || (!maxDefined && !minDefined)) {
      if (isDefined(wholeRange.max)) {
        max = max > wholeRange.max ? wholeRange.max : max;
      }
      min = add(max, rangeLength, -1);
    } else if (minDefined && !maxDefined) {
      if (isDefined(wholeRange.min)) {
        min = min < wholeRange.min ? wholeRange.min : min;
      }
      max = add(min, rangeLength);
    }
  } else if (isDefined(rangeLength)) {
    rangeLength = parseInt(rangeLength, 10);
    if (!isNaN(rangeLength) && isFinite(rangeLength)) {
      rangeLength -= 1;
      if (!maxDefined && !minDefined) {
        max = categories[categories.length - 1];
        min = categories[categories.length - 1 - rangeLength];
      } else if (minDefined && !maxDefined) {
        const categoriesInfo = getCategoriesInfo(categories, min, undefined);
        max = categoriesInfo.categories[rangeLength];
      } else if (!minDefined && maxDefined) {
        const categoriesInfo = getCategoriesInfo(categories, undefined, max);
        min = categoriesInfo.categories[categoriesInfo.categories.length - 1 - rangeLength];
      }
    }
  }

  if (nonDiscrete) {
    if (isDefined(wholeRange.max) && max > wholeRange.max) {
      max = wholeRange.max;
    }
    if (isDefined(wholeRange.min) && min < wholeRange.min) {
      min = wholeRange.min;
    }
  }

  return {
    startValue: min,
    endValue: max,
  };
}

export function valueOf(value: ThemeValue): ThemeValue {
  return value && value.valueOf();
}

export function rangesAreEqual(
  range: ThemeValue,
  rangeFromOptions: VisualRange | ThemeValue[] | null | undefined,
): boolean {
  if (!isDefined(rangeFromOptions)) {
    return false;
  }
  if (Array.isArray(rangeFromOptions)) {
    return range.length === rangeFromOptions.length
    && (range as ThemeValue[]).every((item, i) => valueOf(item) === valueOf(rangeFromOptions[i]));
  }
  return valueOf(range.startValue) === valueOf(rangeFromOptions.startValue)
    && valueOf(range.endValue) === valueOf(rangeFromOptions.endValue);
}

export function pointInCanvas(canvas: Bounds, x: number, y: number): boolean {
  return x >= canvas.left && x <= canvas.right && y >= canvas.top && y <= canvas.bottom;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let getNextDefsSvgId = (): string => {
  const id = `DevExpress_${numDefsSvgElements}`;
  numDefsSvgElements += 1;
  return id;
};

export function extractColor(
  color: string | ChartsColor | undefined,
  isBase?: boolean,
): string | undefined {
  if (isString(color) || !color) {
    return color;
  } if (isBase) {
    return color.base;
  }
  return color.fillId || color.base;
}

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_getCosAndSin(value: typeof getCosAndSin): void {
  getCosAndSin = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_patchFontOptions(value: typeof patchFontOptions): void {
  patchFontOptions = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_updatePanesCanvases(value: typeof updatePanesCanvases): void {
  updatePanesCanvases = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_getNextDefsSvgId(value: typeof getNextDefsSvgId): void {
  getNextDefsSvgId = value;
}
/// #ENDDEBUG
