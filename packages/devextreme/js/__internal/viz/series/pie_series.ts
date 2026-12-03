/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop } from '@ts/core/utils/common';
/// #DEBUG
import { debug } from '@ts/core/utils/console';
/// #ENDDEBUG
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Canvas } from '@ts/viz/core/types';
import { extractColor, map, normalizeAngle } from '@ts/viz/core/utils';

import { chart as barChart } from './bar_series';
import type {
  DrawPointOptions, PieRangeData, PieSeries, SeriesOptions,
} from './base_series';
import type {
  PieCorrection,
  PiePoint,
  PieRadii,
  PointData,
  PointInstance as SeriesPoint,
  PointOptions,
  PointStyles,
} from './points/base_point';
import { chart } from './scatter_series';

const chartScatterSeries = chart;
const barSeries = barChart.bar;

const ANIMATION_DURATION = 0.7;
const INSIDE = 'inside';

export const pie = extend({}, barSeries, {
  _setGroupsSettings(this: PieSeries, animationEnabled: boolean): void {
    chartScatterSeries._setGroupsSettings.call(this, animationEnabled);
    this._labelsGroup.attr({ 'pointer-events': null });
  },

  _createErrorBarGroup: noop,

  _drawPoint(this: PieSeries, options: DrawPointOptions): void {
    const { point } = options;
    const legendCallback = this._legendCallback;
    chartScatterSeries._drawPoint.call(this, options);
    if (!point.isVisible()) {
      point.setInvisibility();
    }
    if (point.isSelected()) {
      legendCallback();
    }
  },

  _getOldPoint(
    this: PieSeries,
    data: PointData,
    oldPointsByArgument: Record<string, PiePoint[]>,
    index: number,
  ): PiePoint | undefined {
    const point = (this._points || [])[index];
    if (point) {
      oldPointsByArgument[point.argument.valueOf()] = oldPointsByArgument[
        point.argument.valueOf()
      ].filter((p) => p !== point);
    }
    return point;
  },

  adjustLabels(this: PieSeries, moveLabelsFromCenter?: boolean): boolean | undefined {
    return (this._points || []).reduce<boolean | undefined>((r, p) => {
      let wrapped = r;
      if (p._label.isVisible()) {
        p.setLabelTrackerData();
        wrapped = p.applyWordWrap(moveLabelsFromCenter) || wrapped;
        p.updateLabelCoord(moveLabelsFromCenter);
        return wrapped;
      }
      return undefined;
    }, false);
  },

  _applyElementsClipRect: noop,

  getColor: noop,

  areErrorBarsVisible: noop,

  drawLabelsWOPoints(this: PieSeries): boolean {
    if (this._options.label.position === INSIDE) {
      return false;
    }

    this._labelsGroup.append(this._extGroups.labelsGroup);
    (this._points || []).forEach((point) => {
      point.drawLabel();
    });

    return true;
  },

  getPointsCount(this: PieSeries): number {
    return this._data.filter((d) => this._checkData(d)).length;
  },

  setMaxPointsCount(this: PieSeries, count: number): void {
    this._pointsCount = count;
  },

  _getCreatingPointOptions(this: PieSeries, data: PointData, dataIndex?: number): PointOptions {
    return this._getPointOptions(data, dataIndex);
  },

  _updateOptions(this: PieSeries, options: SeriesOptions): void {
    this.labelSpace = 0;
    this.innerRadius = this.type === 'pie' ? 0 : options.innerRadius;
  },

  _checkData(
    this: PieSeries,
    data: PointData,
    skippedFields?: Record<string, number>,
  ): boolean {
    const base = barSeries._checkData.call(this, data, skippedFields, {
      value: this.getValueFields()[0],
    });
    return this._options.paintNullPoints ? base : base && data.value !== null;
  },
  _createGroups: chartScatterSeries._createGroups,

  _setMarkerGroupSettings(this: PieSeries): void {
    this._markersGroup.attr({ class: 'dxc-markers' });
  },

  _getMainColor(this: PieSeries, data: PointData, point?: PiePoint): ThemeValue {
    const pointsByArg = this.getPointsByArg(data.argument);
    const argumentIndex = point ? pointsByArg.indexOf(point) : pointsByArg.length;

    return this._options.mainSeriesColor(data.argument, argumentIndex, this._pointsCount);
  },

  _getPointOptions(this: PieSeries, data?: PointData): PointOptions {
    return this._parsePointOptions(this._preparePointOptions(), this._options.label, data);
  },

  _getRangeData(this: PieSeries): PieRangeData {
    return this._rangeData;
  },

  _createPointStyles(
    this: PieSeries,
    pointOptions: ThemeValue,
    data?: PointData,
    point?: SeriesPoint,
  ): PointStyles {
    const mainColor = extractColor(pointOptions.color, true) || this._getMainColor(data, point);
    const colorId = pointOptions.color?.fillId;
    const hoverStyle = pointOptions.hoverStyle || {};
    const selectionStyle = pointOptions.selectionStyle || {};

    if (colorId) {
      this._turnOffHatching(hoverStyle, selectionStyle);
    }

    return {
      labelColor: mainColor,
      normal: this._parsePointStyle(pointOptions, mainColor, mainColor),
      hover: this._parsePointStyle(hoverStyle, colorId || mainColor, mainColor),
      selection: this._parsePointStyle(selectionStyle, colorId || mainColor, mainColor),
      legendStyles: {
        normal: this._createLegendState(pointOptions, mainColor),
        hover: this._createLegendState(hoverStyle, colorId || mainColor),
        selection: this._createLegendState(selectionStyle, colorId || mainColor),
      },
    };
  },

  _getArrangeMinShownValue(this: PieSeries, points: PiePoint[], total: number): number {
    const { minSegmentSize } = this._options;
    let totalMinSegmentSize = 0;
    let totalNotMinValues = 0;

    const pointsCount = total || points.length;

    each(points, (_, point) => {
      if (point.isVisible()) {
        if (point.normalInitialValue < (minSegmentSize * pointsCount) / 360) {
          totalMinSegmentSize += minSegmentSize;
        } else {
          totalNotMinValues += point.normalInitialValue;
        }
      }
    });

    return totalMinSegmentSize < 360
      ? (minSegmentSize * totalNotMinValues) / (360 - totalMinSegmentSize)
      : 0;
  },

  _applyArrangeCorrection(
    this: PieSeries,
    points: PiePoint[],
    minShownValue: number | undefined,
    total: number,
  ): void {
    let pointsCount = total;
    const options = this._options;
    const isClockWise = options.segmentsDirection !== 'anticlockwise';
    const shiftedAngle = isFinite(options.startAngle) ? normalizeAngle(options.startAngle) : 0;
    const { minSegmentSize } = options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let percent;
    let correction = 0;
    let zeroTotalCorrection = 0;

    if (pointsCount === 0) {
      pointsCount = points.filter((el) => el.isVisible()).length;
      zeroTotalCorrection = 1;
    }

    each(isClockWise ? points : points.concat([]).reverse(), (_, point) => {
      const val = point.isVisible() ? zeroTotalCorrection || point.normalInitialValue : 0;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let updatedZeroValue: number | undefined;

      if (
        minSegmentSize
        && point.isVisible()
        && minShownValue !== undefined
        && val < minShownValue
      ) {
        updatedZeroValue = minShownValue;
      }
      percent = val / pointsCount;
      point.correctValue(correction, percent, zeroTotalCorrection + (updatedZeroValue || 0));
      point.shiftedAngle = shiftedAngle;
      correction += updatedZeroValue || val;
    });
    this._rangeData = { val: { min: 0, max: correction } };
  },

  _removePoint(this: PieSeries, point: PiePoint): void {
    const points = this.getPointsByArg(point.argument);
    points.splice(points.indexOf(point), 1); // T485210
    point.dispose();
  },

  arrangePoints(this: PieSeries): void {
    const originalPoints = this._points || [];
    const { minSegmentSize } = this._options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let minShownValue: number | undefined;
    let isAllPointsNegative = true;
    let i = 0;
    const len = originalPoints.length;

    while (i < len && isAllPointsNegative) {
      isAllPointsNegative = originalPoints[i].value <= 0;
      i += 1;
    }

    const points = map(originalPoints, (point) => {
      if (point.value === null || (!isAllPointsNegative && point.value < 0)) {
        this._removePoint(point);
        return null;
      }
      return point;
    });
    this._points = points;
    const maxValue = points.reduce((max, p) => Math.max(max, Math.abs(p.initialValue)), 0);
    points.forEach((p) => {
      p.normalInitialValue = p.initialValue / (maxValue !== 0 ? maxValue : 1);
    });
    const total = points.reduce(
      (sum, point) => sum + (point.isVisible() ? point.normalInitialValue : 0),
      0,
    );
    if (minSegmentSize) {
      minShownValue = this._getArrangeMinShownValue(points, total);
    }
    this._applyArrangeCorrection(points, minShownValue, total);
  },

  correctPosition(this: PieSeries, correction: PieCorrection, canvas: Canvas): void {
    /// #DEBUG
    debug.assert(correction, 'correction was not passed');
    debug.assertParam(correction.centerX, 'correction.centerX was not passed');
    debug.assertParam(correction.centerY, 'correction.centerY was not passed');
    debug.assertParam(correction.radiusInner, 'correction.radiusInner was not passed');
    debug.assertParam(correction.radiusOuter, 'correction.radiusOuter was not passed');
    debug.assertParam(canvas, 'correction.canvas was not passed');
    /// #ENDDEBUG
    each(this._points, (_, point) => {
      point.correctPosition(correction);
    });
    this.setVisibleArea(canvas);
  },

  correctRadius(this: PieSeries, correction: PieRadii): void {
    this._points.forEach((point) => {
      point.correctRadius(correction);
    });
  },

  correctLabelRadius(this: PieSeries, labelRadius: number): void {
    this._points.forEach((point) => {
      point.correctLabelRadius(labelRadius);
    });
  },

  setVisibleArea(this: PieSeries, canvas: Canvas): void {
    this._visibleArea = {
      minX: canvas.left,
      maxX: canvas.width - canvas.right,
      minY: canvas.top,
      maxY: canvas.height - canvas.bottom,
    };
  },

  _applyVisibleArea: noop,

  _animate(this: PieSeries, firstDrawing?: boolean): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    const points = that._points;
    const pointsCount = points && points.length;
    const completeFunc = function (): void {
      that._animateComplete();
    };
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let animatePoint: (p: PiePoint, i: number) => void;

    if (firstDrawing) {
      animatePoint = function (p, i): void {
        p.animate(
          i === pointsCount - 1 ? completeFunc : undefined,
          ANIMATION_DURATION,
          ((1 - ANIMATION_DURATION) * i) / (pointsCount - 1),
        );
      };
    } else {
      animatePoint = function (p, i): void {
        p.animate(i === pointsCount - 1 ? completeFunc : undefined);
      };
    }
    points.forEach(animatePoint);
  },

  getVisiblePoints(this: PieSeries): PiePoint[] {
    return map(this._points, (p) => (p.isVisible() ? p : null));
  },

  getPointsByKeys(this: PieSeries, arg: ThemeValue, argumentIndex: number): PiePoint[] {
    const pointsByArg = this.getPointsByArg(arg);
    return (pointsByArg[argumentIndex] && [pointsByArg[argumentIndex]]) || [];
  },
});

export const doughnut = pie;
export const donut = pie;
