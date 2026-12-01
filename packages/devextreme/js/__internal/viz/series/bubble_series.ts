/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable consistent-return */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { MarginOptions } from '@ts/viz/core/utils';

import { chart as areaChart } from './area_series';
import { chart as barChart, polar as barPolar } from './bar_series';
import type {
  AggregationInfo, ChartSeries, SeriesOptions,
} from './base_series';
import { chart as lineChart } from './line_series';
import type { PointData } from './points/base_point';
import { chart as scatterSeries } from './scatter_series';

const lineSeries = lineChart.line;
const areaSeries = areaChart.area;
const chartBarSeries = barChart.bar;
const polarBarSeries = barPolar.bar;

const _extend = extend;
const _each = each;
const _noop = noop;

const bubbleSeries = _extend({}, scatterSeries, {
  _calculateErrorBars: _noop,

  _getMainColor: chartBarSeries._getMainColor,

  _createPointStyles: chartBarSeries._createPointStyles,

  _updatePointsVisibility: chartBarSeries._updatePointsVisibility,

  _getOptionsForPoint: chartBarSeries._getOptionsForPoint,

  _applyMarkerClipRect: lineSeries._applyElementsClipRect,

  _parsePointStyle: polarBarSeries._parsePointStyle,

  _createLegendState: areaSeries._createLegendState,

  _getColorId: areaSeries._getColorId,

  _setMarkerGroupSettings: polarBarSeries._setMarkerGroupSettings,

  areErrorBarsVisible: _noop,

  _createErrorBarGroup: _noop,

  _checkData(
    this: ChartSeries,
    data: PointData,
    skippedFields?: Record<string, number>,
  ): boolean {
    return scatterSeries._checkData.call(this, data, skippedFields, {
      value: this.getValueFields()[0],
      size: this.getSizeField(),
    });
  },

  _getPointDataSelector(
    this: ChartSeries,
    data?: ThemeValue,
    options?: SeriesOptions,
  ): (data: ThemeValue) => PointData {
    const sizeField = this.getSizeField();
    const baseGetter = scatterSeries._getPointDataSelector.call(this);

    return (data) => {
      const pointData = baseGetter(data);
      pointData.size = data[sizeField];
      return pointData;
    };
  },

  _aggregators: {
    avg({ data, intervalStart, intervalEnd }: AggregationInfo, series: ChartSeries): ThemeValue {
      if (!data.length) {
        return;
      }

      const valueField = series.getValueFields()[0];
      const sizeField = series.getSizeField();
      const aggregate = data.reduce<number[]>((result, item) => {
        result[0] += item[valueField];
        result[1] += item[sizeField];
        result[2] += 1;
        return result;
      }, [0, 0, 0]);

      return {
        [valueField]: aggregate[0] / aggregate[2],
        [sizeField]: aggregate[1] / aggregate[2],
        [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
      };
    },
  },

  getValueFields(this: ChartSeries): string[] {
    return [this._options.valueField || 'val'];
  },

  getSizeField(this: ChartSeries): string {
    return this._options.sizeField || 'size';
  },

  _animate(this: ChartSeries): void {
    const that = this;
    const lastPointIndex = that._drawnPoints.length - 1;
    const labelsGroup = that._labelsGroup;
    const labelAnimFunc = function (): void {
      labelsGroup && labelsGroup.animate({ opacity: 1 }, { duration: that._defaultDuration });
    };

    _each(that._drawnPoints || [], (i, p) => {
      p.animate(i === lastPointIndex ? labelAnimFunc : undefined, {
        r: p.bubbleSize,
        translateX: p.x,
        translateY: p.y,
      });
    });
  },

  _patchMarginOptions(options: MarginOptions): MarginOptions {
    options.processBubbleSize = true;
    return options;
  },
});

const chart = { bubble: bubbleSeries };

export {
  chart,
};
