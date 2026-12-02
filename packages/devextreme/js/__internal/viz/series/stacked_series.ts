/* eslint-disable prefer-spread */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop as _noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { clone } from '@ts/core/utils/object';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Coords } from '@ts/viz/core/types';
import { map } from '@ts/viz/core/utils';

import { chart as areaSeries } from './area_series';
import { chart as _chart, polar as _polar } from './bar_series';
import type {
  AreaSegment, ChartSeries, SeriesInstance, SeriesOptions,
} from './base_series';
import { chart as lineSeries } from './line_series';
import type { PointInstance as SeriesPoint } from './points/base_point';

type StackedPoint = Coords & { argument: ThemeValue };

const chartAreaSeries = areaSeries.area;
const chartBarSeries = _chart.bar;

const baseStackedSeries = {
  _calculateErrorBars: _noop,
  _updateOptions(this: SeriesInstance, options: SeriesOptions): void {
    this._stackName = `axis_${options.axis || 'default'}`;
  },
};

const stackedLineSeries = _extend({}, lineSeries.line, baseStackedSeries, { });
const stackedSplineSeries = _extend({}, lineSeries.spline, baseStackedSeries, {});
const fullStackedLineSeries = _extend({}, lineSeries.line, baseStackedSeries, {
  getValueRangeInitialValue: areaSeries.area.getValueRangeInitialValue,
});
const fullStackedSplineSeries = _extend({}, lineSeries.spline, baseStackedSeries, {
  getValueRangeInitialValue: areaSeries.area.getValueRangeInitialValue,
});
const stackedBar = _extend({}, chartBarSeries, baseStackedSeries, {
  _updateOptions(this: SeriesInstance, options: SeriesOptions): void {
    baseStackedSeries._updateOptions.call(this, options);
    this._stackName = `${this._stackName}_stack_${options.stack || 'default'}`;
  },
});
const fullStackedBarSeries = _extend({}, chartBarSeries, baseStackedSeries, {
  _updateOptions: stackedBar._updateOptions,
});

function clonePoint(
  point: SeriesPoint,
  value: ThemeValue,
  minValue: ThemeValue,
  position: string,
): SeriesPoint {
  const clonedPoint = clone(point);
  clonedPoint.value = value;
  clonedPoint.minValue = minValue;
  clonedPoint.translate();
  clonedPoint.argument += position;
  return clonedPoint;
}

function preparePointsForStackedAreaSegment(points: SeriesPoint[]): SeriesPoint[] {
  let i = 0;
  let p: SeriesPoint;
  const result: SeriesPoint[][] = [];
  let array: SeriesPoint[];
  const len = points.length;

  while (i < len) {
    p = points[i];
    array = [p];
    if (p.leftHole) {
      array = [clonePoint(p, p.leftHole, p.minLeftHole, 'left'), p];
    }
    if (p.rightHole) {
      array.push(clonePoint(p, p.rightHole, p.minRightHole, 'right'));
    }
    result.push(array);
    i += 1;
  }

  return result.flat();
}
const stackedAreaSeries = _extend({}, chartAreaSeries, baseStackedSeries, {
  _prepareSegment(this: ChartSeries, points: SeriesPoint[], rotated?: boolean): AreaSegment {
    return chartAreaSeries._prepareSegment.call(
      this,
      preparePointsForStackedAreaSegment(points),
      rotated,
    );
  },
  _appendInGroup(this: SeriesInstance): void {
    this._group.append(this._extGroups.seriesGroup).toBackground();
  },
});

function getPointsByArgFromPrevSeries(
  prevSeries: SeriesInstance | undefined,
  argument: ThemeValue,
): StackedPoint[] | undefined {
  let currentSeries = prevSeries;
  let result: StackedPoint[] | undefined;
  while (!result && currentSeries) {
    result = currentSeries._segmentByArg && currentSeries._segmentByArg[argument]; // T357324
    currentSeries = currentSeries._prevSeries;
  }
  return result;
}
const stackedSplineAreaSeries = _extend({}, areaSeries.splinearea, baseStackedSeries, {
  _prepareSegment(this: ChartSeries, points: SeriesPoint[], rotated?: boolean): AreaSegment {
    const that = this;
    let areaSegment: AreaSegment;
    const stackedPoints = preparePointsForStackedAreaSegment(points);
    if (!that._prevSeries || stackedPoints.length === 1) {
      areaSegment = areaSeries.splinearea._prepareSegment.call(this, stackedPoints, rotated);
    } else {
      const forwardPoints = lineSeries.spline._calculateBezierPoints(stackedPoints, rotated);
      let backwardPoints = map(
        stackedPoints,
        (p): StackedPoint => Object.assign(p.getCoords(true), { argument: p.argument }),
      );
      let prevSeriesForwardPoints: SeriesPoint[] = [];
      const pointByArg: Record<string, StackedPoint[]> = {};
      let i = 0;
      const len = that._prevSeries._segments.length;

      while (i < len) {
        prevSeriesForwardPoints = prevSeriesForwardPoints.concat(
          that._prevSeries._segments[i].line,
        );
        i += 1;
      }

      each(prevSeriesForwardPoints, (_, p) => {
        if (p.argument !== null) {
          const argument = p.argument.valueOf();
          if (!pointByArg[argument]) {
            pointByArg[argument] = [p];
          } else {
            pointByArg[argument].push(p);
          }
        }
      });
      that._prevSeries._segmentByArg = pointByArg;
      backwardPoints = lineSeries.spline._calculateBezierPoints(backwardPoints, rotated);
      each(backwardPoints, (i, p) => {
        const argument = p.argument.valueOf();
        let prevSeriesPoints: StackedPoint[] | undefined;
        if (i % 3 === 0) {
          prevSeriesPoints = pointByArg[argument]
            || getPointsByArgFromPrevSeries(that._prevSeries, argument);
          if (prevSeriesPoints) {
            const firstPrevSeriesPoint = prevSeriesPoints[0];
            const thirdPrevSeriesPoint = prevSeriesPoints[2];
            backwardPoints[i - 1]
              && firstPrevSeriesPoint
              && (backwardPoints[i - 1] = firstPrevSeriesPoint);
            backwardPoints[i + 1] && (backwardPoints[i + 1] = thirdPrevSeriesPoint || p);
          }
        }
      });
      areaSegment = {
        line: forwardPoints,
        area: [...forwardPoints, ...backwardPoints.reverse()],
      };
      that._areaPointsToSplineAreaPoints(areaSegment.area);
    }
    return areaSegment;
  },
  _appendInGroup: stackedAreaSeries._appendInGroup,
});
const fullStackedAreaSeries = _extend({}, chartAreaSeries, baseStackedSeries, {
  _prepareSegment: stackedAreaSeries._prepareSegment,
  _appendInGroup: stackedAreaSeries._appendInGroup,
});
const fullStackedSplineAreaSeries = _extend({}, areaSeries.splinearea, baseStackedSeries, {
  _prepareSegment: stackedSplineAreaSeries._prepareSegment,
  _appendInGroup: stackedAreaSeries._appendInGroup,
});
const polarStackedBarSeries = _extend({}, _polar.bar, baseStackedSeries, {
  _updateOptions(this: SeriesInstance, options: SeriesOptions): void {
    baseStackedSeries._updateOptions.call(this, options);
    this._stackName = `${this._stackName}_stack_${options.stack || 'default'}`;
  },
});

const chart = {
  stackedline: stackedLineSeries,
  stackedspline: stackedSplineSeries,
  fullstackedline: fullStackedLineSeries,
  fullstackedspline: fullStackedSplineSeries,
  stackedbar: stackedBar,
  fullstackedbar: fullStackedBarSeries,
  stackedarea: stackedAreaSeries,
  stackedsplinearea: stackedSplineAreaSeries,
  fullstackedarea: fullStackedAreaSeries,
  fullstackedsplinearea: fullStackedSplineAreaSeries,
};
const polar = { stackedbar: polarStackedBarSeries };

export {
  chart,
  polar,
};
