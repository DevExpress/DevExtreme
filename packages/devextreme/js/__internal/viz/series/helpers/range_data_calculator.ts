/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable prefer-spread */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { VisualRange } from '@js/common/charts';
import { noop } from '@ts/core/utils/common';
import { isDefined, isObject } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { SeriesDataTypes } from '@ts/viz/components/data_validator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { getAddFunction, getLog, unique } from '@ts/viz/core/utils';
import type { ChartSeries, SeriesInstance } from '@ts/viz/series/base_series';
import type { PointInstance } from '@ts/viz/series/points/base_point';
import type { RangeData } from '@ts/viz/translators/range';

export interface SeriesRangeData {
  arg: RangeData;
  val: RangeData;
  viewport?: RangeData;
}

type DataType = SeriesDataTypes['valueAxisType'];

type RangeCalculator = (range: RangeData, minValue: ThemeValue, maxValue: ThemeValue) => void;

type GetLogFunction = (value: number) => number;

type ViewportFilter = (argument: ThemeValue) => boolean;

interface Viewport {
  startValue?: ThemeValue;
  endValue?: ThemeValue;
  length?: VisualRange['length'];
  categories?: ThemeValue[];
}

type ViewportReducer = (
  range: RangeData,
  point: PointInstance,
  index: number,
  points: PointInstance[],
) => RangeData;

export type ValuesInViewport = [ThemeValue[], ThemeValue[]];

const DISCRETE = 'discrete';
const {
  abs, floor, ceil, min,
} = Math;

function continuousRangeCalculator(
  range: RangeData,
  minValue: ThemeValue,
  maxValue: ThemeValue,
): void {
  range.min = range.min < minValue ? range.min : minValue;
  range.max = range.max > maxValue ? range.max : maxValue;
}

function createGetLogFunction(axisType: DataType, axis: AxisInstance): GetLogFunction | null {
  if (axisType !== 'logarithmic') {
    return null;
  }
  const base = axis.getOptions().logarithmBase;

  return (value: number): number => {
    const log = getLog(abs(value), base);
    const round = log < 0 ? floor : ceil;
    return round(log);
  };
}

function getRangeCalculator(
  axisType: DataType,
  axis?: AxisInstance | false | null,
  getLog?: GetLogFunction | null,
): RangeCalculator {
  let rangeCalculator: RangeCalculator = continuousRangeCalculator;
  if (axisType === DISCRETE) {
    rangeCalculator = function (range, minValue, maxValue): void {
      if (minValue !== maxValue) {
        // @ts-expect-error a discrete range always has categories
        range.categories.push(maxValue);
      }
      // @ts-expect-error a discrete range always has categories
      range.categories.push(minValue);
    };
  } else if (axis) {
    rangeCalculator = function (range, value): void {
      const interval = axis.calculateInterval(value, range.prevValue);
      const minInterval = range.interval;

      range.interval = (
        minInterval !== undefined && minInterval < interval ? minInterval : interval
      ) || minInterval;
      range.prevValue = value;
      continuousRangeCalculator(range, value, value);
    };
  }

  if (getLog) {
    return (range, minValue, maxValue): void => {
      const minArgs: number[] = [];
      rangeCalculator(range, minValue, maxValue);
      minValue !== 0 && minArgs.push(getLog(minValue));
      maxValue !== 0 && minArgs.push(getLog(maxValue));
      const linearThreshold = min.apply(null, minArgs);
      range.linearThreshold = range.linearThreshold < linearThreshold
        ? range.linearThreshold
        : linearThreshold;
    };
  }
  return rangeCalculator;
}

function getInitialRange(
  axisType: DataType,
  dataType: DataType,
  firstValue: ThemeValue,
): RangeData {
  const range: RangeData = {
    axisType,
    dataType,
  };

  if (axisType === DISCRETE) {
    range.categories = [];
  } else {
    range.min = isObject(firstValue) ? firstValue.min : firstValue;
    range.max = isObject(firstValue) ? firstValue.max : firstValue;
  }
  return range;
}

function processCategories(range: RangeData): RangeData {
  if (range.categories) {
    range.categories = unique(range.categories);
  }
  return range;
}

function getValueForArgument(
  point: PointInstance,
  extraPoint: PointInstance | undefined,
  x: ThemeValue,
  range: RangeData,
): ThemeValue {
  if (extraPoint && isDefined(extraPoint.value)) {
    const y1 = point.value;
    const y2 = extraPoint.value;
    const x1 = point.argument;
    const x2 = extraPoint.argument;

    const r = ((x - x1) * (y2 - y1)) / (x2 - x1) + y1.valueOf();
    return range.dataType === 'datetime' ? new Date(r) : r;
  }
  return point.value;
}

function calculateRangeBetweenPoints(
  rangeCalculator: RangeCalculator,
  range: RangeData,
  point: PointInstance,
  prevPoint: PointInstance | undefined,
  bound: ThemeValue,
): void {
  const value = getValueForArgument(point, prevPoint, bound, range);
  rangeCalculator(range, value, value);
}

function isLineSeries(series: SeriesInstance): boolean {
  return series.type.toLowerCase().includes('line') || series.type.toLowerCase().includes('area');
}

function getViewportReducer(series: ChartSeries): ViewportReducer {
  const rangeCalculator = getRangeCalculator(series.valueAxisType);
  const argumentAxis = series.getArgumentAxis();
  const viewport: Viewport = argumentAxis && series.getArgumentAxis().visualRange() || {};
  const calculatePointBetweenPoints = isLineSeries(series) ? calculateRangeBetweenPoints : noop;

  if (argumentAxis && argumentAxis.getMarginOptions().checkInterval) {
    const range = series.getArgumentAxis().getTranslator().getBusinessRange();
    const add = getAddFunction(range, false);
    const { interval } = range;

    if (
      interval !== undefined
      && isFinite(interval)
      && isDefined(viewport.startValue)
      && isDefined(viewport.endValue)
    ) {
      viewport.startValue = add(viewport.startValue, interval, -1);
      viewport.endValue = add(viewport.endValue, interval);
    }
  }

  const viewportFilter = getViewPortFilter(viewport);

  return function (range, point, index, points): RangeData {
    const { argument } = point;

    if (!point.hasValue()) {
      return range;
    }

    if (viewportFilter(argument)) {
      if (!range.startCalc) {
        range.startCalc = true;
        calculatePointBetweenPoints(
          rangeCalculator,
          range,
          point,
          points[index - 1],
          viewport.startValue,
        );
      }
      rangeCalculator(
        range,
        point.getMinValue(),
        point.getMaxValue(),
      );
    } else if (
      !viewport.categories
      && isDefined(viewport.startValue)
      && argument > viewport.startValue
    ) {
      if (!range.startCalc) {
        calculatePointBetweenPoints(
          rangeCalculator,
          range,
          point,
          points[index - 1],
          viewport.startValue,
        );
      }
      range.endCalc = true;
      calculatePointBetweenPoints(
        rangeCalculator,
        range,
        point,
        points[index - 1],
        viewport.endValue,
      );
    }

    return range;
  };
}

function getViewPortFilter(viewport: Viewport): ViewportFilter {
  if (viewport.categories) {
    const dictionary = viewport.categories.reduce<Record<string, boolean>>((result, category) => {
      result[category.valueOf()] = true;
      return result;
    }, {});
    return (argument): boolean => isDefined(argument) && dictionary[argument.valueOf()];
  }
  if (!isDefined(viewport.startValue) && !isDefined(viewport.endValue)) {
    return (): boolean => true;
  }
  if (!isDefined(viewport.endValue)) {
    return (argument): boolean => argument >= viewport.startValue;
  }
  if (!isDefined(viewport.startValue)) {
    return (argument): boolean => argument <= viewport.endValue;
  }
  return (argument): boolean => argument >= viewport.startValue && argument <= viewport.endValue;
}

export default {
  getViewPortFilter,

  getArgumentRange(series: ChartSeries): RangeData {
    const data = series._data || [];
    let range: RangeData = {};
    if (data.length) {
      if (series.argumentAxisType === DISCRETE) {
        range = {
          categories: data.map((item): ThemeValue => item.argument),
        };
      } else {
        let interval: number | undefined;
        if (data.length > 1) {
          const i1 = series.getArgumentAxis().calculateInterval(data[0].argument, data[1].argument);
          const i2 = series
            .getArgumentAxis()
            .calculateInterval(data[data.length - 1].argument, data[data.length - 2].argument);
          interval = min(i1, i2);
        }
        range = {
          min: data[0].argument,
          max: data[data.length - 1].argument,
          interval,
        };
      }
    }
    return processCategories(range);
  },

  getRangeData(
    this: { getArgumentRange: (series: ChartSeries) => RangeData },
    series: ChartSeries,
  ): SeriesRangeData {
    const points = series.getPoints();
    const useAggregation = series.useAggregation();
    const argumentAxis = series.getArgumentAxis();
    const argumentCalculator = getRangeCalculator(
      series.argumentAxisType,
      points.length > 1 && argumentAxis,
      createGetLogFunction(series.argumentAxisType, argumentAxis),
    );
    const valueRangeCalculator = getRangeCalculator(
      series.valueAxisType,
      null,
      createGetLogFunction(series.valueAxisType, series.getValueAxis()),
    );
    const viewportReducer = getViewportReducer(series);
    const range = points.reduce<Required<SeriesRangeData>>(
      (range, point, index, points) => {
        const { argument } = point;
        if (!point.isArgumentCorrect()) {
          return range;
        }

        argumentCalculator(range.arg, argument, argument);
        if (point.hasValue()) {
          valueRangeCalculator(range.val, point.getMinValue(), point.getMaxValue());
          viewportReducer(range.viewport, point, index, points);
        }
        return range;
      },
      {
        arg: getInitialRange(
          series.argumentAxisType,
          series.argumentType,
          argumentAxis?.aggregatedPointBetweenTicks()
            ? undefined
            : series.getArgumentRangeInitialValue(),
        ),
        val: getInitialRange(
          series.valueAxisType,
          series.valueType,
          points.length ? series.getValueRangeInitialValue() : undefined,
        ),
        viewport: getInitialRange(
          series.valueAxisType,
          series.valueType,
          points.length ? series.getValueRangeInitialValue() : undefined,
        ),
      },
    );

    if (useAggregation) {
      const argumentRange = this.getArgumentRange(series);
      if (series.argumentAxisType === DISCRETE) {
        range.arg = argumentRange;
      } else {
        const viewport = argumentAxis.getViewport();
        if (isDefined(viewport.startValue) || isDefined(viewport.length)) {
          argumentCalculator(range.arg, argumentRange.min, argumentRange.min);
        }
        if (
          isDefined(viewport.endValue)
          || (isDefined(viewport.length) && isDefined(viewport.startValue))
        ) {
          argumentCalculator(range.arg, argumentRange.max, argumentRange.max);
        }
      }
    }

    processCategories(range.arg);
    processCategories(range.val);

    return range;
  },

  getViewport(series: ChartSeries): RangeData {
    const points = series.getPoints();
    let range: RangeData = {};
    const reducer = getViewportReducer(series);
    range = getInitialRange(
      series.valueAxisType,
      series.valueType,
      points.length ? series.getValueRangeInitialValue() : undefined,
    );
    points.some((point, index) => {
      reducer(range, point, index, points);
      return range.endCalc;
    });

    return range;
  },

  getPointsInViewPort(series: ChartSeries): ValuesInViewport {
    const argumentViewPortFilter = getViewPortFilter(series.getArgumentAxis().visualRange() || {});
    const valueViewPort: Viewport = series.getValueAxis().visualRange() || {};
    const valueViewPortFilter = getViewPortFilter(valueViewPort);
    const points = series.getPoints();
    const addValue = function (values: ThemeValue[], point: PointInstance, isEdge?: boolean): void {
      const minValue = point.getMinValue();
      const maxValue = point.getMaxValue();
      const isMinValueInViewPort = valueViewPortFilter(minValue);
      const isMaxValueInViewPort = valueViewPortFilter(maxValue);

      if (isMinValueInViewPort) {
        values.push(minValue);
      }
      if (maxValue !== minValue && isMaxValueInViewPort) {
        values.push(maxValue);
      }
      if (isEdge && !isMinValueInViewPort && !isMaxValueInViewPort) {
        if (!values.length) {
          values.push(valueViewPort.startValue);
        } else {
          values.push(valueViewPort.endValue);
        }
      }
    };
    const addEdgePoints = isLineSeries(series) ? function (
      result: ValuesInViewport,
      points: PointInstance[],
      index: number,
    ): void {
      const point = points[index];
      const prevPoint = points[index - 1];
      const nextPoint = points[index + 1];

      if (nextPoint && argumentViewPortFilter(nextPoint.argument)) {
        addValue(result[1], point, true);
      }

      if (prevPoint && argumentViewPortFilter(prevPoint.argument)) {
        addValue(result[1], point, true);
      }
    } : noop;
    const checkPointInViewport = function (
      result: ValuesInViewport,
      point: PointInstance,
      index: number,
    ): ValuesInViewport {
      if (argumentViewPortFilter(point.argument)) {
        addValue(result[0], point);
      } else {
        addEdgePoints(result, points, index);
      }
      return result;
    };

    return points.reduce<ValuesInViewport>(checkPointInViewport, [[], []]);
  },
};
