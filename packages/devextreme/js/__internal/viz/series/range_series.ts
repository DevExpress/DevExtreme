/* eslint-disable no-self-compare */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable @typescript-eslint/prefer-for-of */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable consistent-return */
/* eslint-disable no-multi-assign */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop as _noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { Coords } from '@ts/viz/core/types';
import { map as _map } from '@ts/viz/core/utils';

import { chart as areaChart } from './area_series';
import { chart as barChart } from './bar_series';
import type {
  AggregationInfo,
  AreaElement,
  AreaSegment,
  ChartSeries,
  DrawPointOptions,
  SeriesSegment,
} from './base_series';
import type { PointData, PointInstance as SeriesPoint } from './points/base_point';
import { chart as scatterSeries } from './scatter_series';

const _extend = extend;

type RangeAreaSegment = AreaSegment & { bottomLine: Coords[] };
// @ts-expect-error
const barSeries = barChart.bar;
const areaSeries = areaChart.area;

const baseRangeSeries = {

  areErrorBarsVisible: _noop,
  _createErrorBarGroup: _noop,

  _checkData(
    this: ChartSeries,
    data: PointData,
    skippedFields?: Record<string, number>,
  ): boolean {
    const valueFields = this.getValueFields();
    return scatterSeries._checkData.call(this, data, skippedFields, {
      minValue: valueFields[0],
      value: valueFields[1],
    }) && data.minValue === data.minValue;
  },
  getValueRangeInitialValue: scatterSeries.getValueRangeInitialValue,

  _getPointDataSelector(this: ChartSeries, data?: ThemeValue): (data: ThemeValue) => PointData {
    const valueFields = this.getValueFields();
    const val1Field = valueFields[0];
    const val2Field = valueFields[1];
    const tagField = this.getTagField();
    const argumentField = this.getArgumentField();

    return (data) => ({
      tag: data[tagField],
      minValue: this._processEmptyValue(data[val1Field]),
      value: this._processEmptyValue(data[val2Field]),
      argument: data[argumentField],
      data,
    });
  },

  _defaultAggregator: 'range',

  _aggregators: {
    range(
      { intervalStart, intervalEnd, data }: AggregationInfo,
      series: ChartSeries,
    ): ThemeValue {
      if (!data.length) {
        return;
      }

      const valueFields = series.getValueFields();
      const val1Field = valueFields[0];
      const val2Field = valueFields[1];

      const result = data.reduce<Record<string, ThemeValue>>((result, item) => {
        const val1 = item[val1Field];
        const val2 = item[val2Field];

        if (!_isDefined(val1) || !_isDefined(val2)) {
          return result;
        }

        result[val1Field] = Math.min(result[val1Field], Math.min(val1, val2));
        result[val2Field] = Math.max(result[val2Field], Math.max(val1, val2));

        return result;
      }, {
        [val1Field]: Infinity,
        [val2Field]: -Infinity,
        [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
      });

      if (!isFinite(result[val1Field]) || !isFinite(result[val2Field])) {
        if (
          data.filter((i) => i[val1Field] === null && i[val2Field] === null).length === data.length
        ) {
          result[val1Field] = result[val2Field] = null;
        } else {
          return;
        }
      }

      return result;
    },
  },

  getValueFields(this: ChartSeries): string[] {
    return [this._options.rangeValue1Field || 'val1', this._options.rangeValue2Field || 'val2'];
  },

  getSeriesPairCoord(this: ChartSeries, coord: number, isArgument: boolean): number | null {
    let oppositeCoord: number | null = null;
    const { rotated } = this._options;
    const isOpposite = !isArgument && !rotated || isArgument && rotated;
    const coordName = isOpposite ? 'vy' : 'vx';
    const minCoordName = rotated ? 'minX' : 'minY';
    const oppositeCoordName = isOpposite ? 'vx' : 'vy';
    const points = this.getPoints();

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      let tmpCoord;

      if (isArgument) {
        tmpCoord = p.getCenterCoord()[coordName[1]] === coord ? p[oppositeCoordName] : undefined;
      } else {
        const coords = [
          Math.min(p[coordName], p[minCoordName]),
          Math.max(p[coordName], p[minCoordName]),
        ];
        tmpCoord = coord >= coords[0] && coord <= coords[1] ? p[oppositeCoordName] : undefined;
      }

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },
};
const rangeBarSeries = _extend({}, barSeries, baseRangeSeries);
const rangeAreaSeries = _extend({}, areaSeries, {
  _drawPoint(this: ChartSeries, options: DrawPointOptions): void {
    const { point } = options;

    if (point.isInVisibleArea()) {
      point.clearVisibility();
      point.draw(this._renderer, options.groups);
      this._drawnPoints.push(point);
      if (!point.visibleTopMarker) {
        point.hideMarker('top');
      }
      if (!point.visibleBottomMarker) {
        point.hideMarker('bottom');
      }
    } else {
      point.setInvisibility();
    }
  },

  _prepareSegment(
    this: ChartSeries,
    points: SeriesPoint[],
    rotated?: boolean,
  ): RangeAreaSegment {
    const processedPoints = this._processSinglePointsAreaSegment(points, rotated);
    const processedMinPointsCoords = _map(processedPoints, (pt) => pt.getCoords(true));

    return {
      line: processedPoints,
      bottomLine: processedMinPointsCoords,
      area: _map(processedPoints, (pt) => pt.getCoords()).concat(
        processedMinPointsCoords.slice().reverse(),
      ),
      singlePointSegment: processedPoints !== points,
    };
  },

  _getDefaultSegment(this: ChartSeries, segment: SeriesSegment): AreaSegment<Coords> {
    const defaultSegment = areaSeries._getDefaultSegment.call(this, segment);
    defaultSegment.bottomLine = defaultSegment.line;
    return defaultSegment;
  },

  _removeElement(this: ChartSeries, element: AreaElement): void {
    areaSeries._removeElement.call(this, element);
    element.bottomLine && element.bottomLine.remove();
  },

  _drawElement(
    this: ChartSeries,
    segment: RangeAreaSegment,
    group?: SvgElementInstance,
  ): AreaElement {
    const that = this;
    const drawnElement = areaSeries._drawElement.call(that, segment);
    drawnElement.bottomLine = that._bordersGroup && that._createBorderElement(segment.bottomLine, { 'stroke-width': that._styles.normal.border['stroke-width'] }).append(that._bordersGroup);

    return drawnElement;
  },

  _applyStyle(this: ChartSeries, style: SvgAttributes): void {
    const that = this;
    const elementsGroup = that._elementsGroup;
    const bordersGroup = that._bordersGroup;

    elementsGroup && elementsGroup.smartAttr(style.elements);
    bordersGroup && bordersGroup.attr(style.border);
    (that._graphics || []).forEach((graphic) => {
      graphic.line && graphic.line.attr({ 'stroke-width': style.border['stroke-width'] });
      graphic.bottomLine && graphic.bottomLine.attr({ 'stroke-width': style.border['stroke-width'] });
    });
  },

  _updateElement(
    this: ChartSeries,
    element: AreaElement,
    segment: SeriesSegment<Coords>,
    animate?: boolean,
    complete?: () => void,
  ): void {
    const bottomLineParams = { points: segment.bottomLine };
    const bottomBorderElement = element.bottomLine;

    areaSeries._updateElement.call(this, element, segment, animate, complete);

    if (bottomBorderElement) {
      animate
        ? bottomBorderElement.animate(bottomLineParams)
        : bottomBorderElement.attr(bottomLineParams);
    }
  },
}, baseRangeSeries);

const chart = { rangebar: rangeBarSeries, rangearea: rangeAreaSeries };

export {
  chart,
};
