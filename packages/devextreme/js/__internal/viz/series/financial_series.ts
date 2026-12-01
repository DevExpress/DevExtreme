/* eslint-disable no-self-compare */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/prefer-for-of */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable consistent-return */
/* eslint-disable no-multi-assign */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop as _noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes } from '@ts/viz/core/renderers/renderer';
import type { MarginOptions } from '@ts/viz/core/utils';
import { extractColor, normalizeEnum as _normalizeEnum } from '@ts/viz/core/utils';

import { chart as barChart } from './bar_series';
import type {
  AggregationInfo, ChartSeries, FinancialSeries, SeriesOptions,
} from './base_series';
import type {
  FinancialPointOptions,
  FinancialPointStyles,
  PointData,
  PointOptions,
  PointStyle,
  PointStyles,
} from './points/base_point';
import { chart as scatterSeries } from './scatter_series';

const barSeries = barChart.bar;

const DEFAULT_FINANCIAL_POINT_SIZE = 10;

export const stock = _extend({}, scatterSeries, {
  _animate: _noop,

  _applyMarkerClipRect(this: ChartSeries, settings: SvgAttributes): void {
    settings['clip-path'] = this._forceClipping ? this._paneClipRectID : this._widePaneClipRectID;
  },

  _updatePointsVisibility: barSeries._updatePointsVisibility,

  _getOptionsForPoint: barSeries._getOptionsForPoint,

  _createErrorBarGroup: _noop,

  areErrorBarsVisible: _noop,
  _createGroups: scatterSeries._createGroups,

  _setMarkerGroupSettings(this: FinancialSeries): void {
    const that = this;
    const markersGroup = that._markersGroup;
    const styles = that._createPointStyles(that._getMarkerGroupOptions());
    const defaultStyle = _extend(styles.normal, { class: 'default-markers' });
    const defaultPositiveStyle = _extend(styles.positive.normal, { class: 'default-positive-markers' });
    const reductionStyle = _extend(styles.reduction.normal, { class: 'reduction-markers' });
    const reductionPositiveStyle = _extend(styles.reductionPositive.normal, { class: 'reduction-positive-markers' });
    const markerSettings = { class: 'dxc-markers' };

    that._applyMarkerClipRect(markerSettings);
    markersGroup.attr(markerSettings);
    that._createGroup('defaultMarkersGroup', markersGroup, markersGroup, defaultStyle);
    that._createGroup('reductionMarkersGroup', markersGroup, markersGroup, reductionStyle);
    that._createGroup('defaultPositiveMarkersGroup', markersGroup, markersGroup, defaultPositiveStyle);
    that._createGroup('reductionPositiveMarkersGroup', markersGroup, markersGroup, reductionPositiveStyle);
  },

  _setGroupsSettings(this: ChartSeries): void {
    scatterSeries._setGroupsSettings.call(this, false);
  },

  _getCreatingPointOptions(this: FinancialSeries): PointOptions {
    const that = this;
    let defaultPointOptions: FinancialPointOptions;
    let creatingPointOptions = that._predefinedPointOptions;

    if (!creatingPointOptions) {
      defaultPointOptions = this._getPointOptions();
      that._predefinedPointOptions = creatingPointOptions = _extend(
        true,
        { styles: {} },
        defaultPointOptions,
      );
      const normalStyle = {
        'stroke-width': defaultPointOptions.styles
          && defaultPointOptions.styles.normal
          && defaultPointOptions.styles.normal['stroke-width'],
      };
      creatingPointOptions.styles.normal = normalStyle;
      creatingPointOptions.styles.positive.normal = normalStyle;
      creatingPointOptions.styles.reduction.normal = normalStyle;
      creatingPointOptions.styles.reductionPositive.normal = normalStyle;
    }

    return creatingPointOptions;
  },

  _checkData(
    this: ChartSeries,
    data: PointData,
    skippedFields?: Record<string, number>,
  ): boolean {
    const valueFields = this.getValueFields();
    return scatterSeries._checkData.call(this, data, skippedFields, {
      openValue: valueFields[0],
      highValue: valueFields[1],
      lowValue: valueFields[2],
      closeValue: valueFields[3],
    }) && data.highValue === data.highValue
      && data.lowValue === data.lowValue;
  },

  _getPointDataSelector(
    this: ChartSeries,
    data?: ThemeValue,
    options?: SeriesOptions,
  ): (data: ThemeValue) => PointData {
    const that = this;
    let level: string;
    const valueFields = that.getValueFields();
    const argumentField = that.getArgumentField();
    const openValueField = valueFields[0];
    const highValueField = valueFields[1];
    const lowValueField = valueFields[2];
    const closeValueField = valueFields[3];

    that.level = that._options.reduction.level;

    switch (_normalizeEnum(that.level)) {
      case 'open':
        level = openValueField;
        break;
      case 'high':
        level = highValueField;
        break;
      case 'low':
        level = lowValueField;
        break;
      default:
        level = closeValueField;
        that.level = 'close';
        break;
    }

    let prevLevelValue: ThemeValue;

    return (data) => {
      const reductionValue = data[level];

      let isReduction = false;

      if (_isDefined(reductionValue)) {
        if (_isDefined(prevLevelValue)) {
          isReduction = reductionValue < prevLevelValue;
        }
        prevLevelValue = reductionValue;
      }

      return {
        argument: data[argumentField],
        highValue: this._processEmptyValue(data[highValueField]),
        lowValue: this._processEmptyValue(data[lowValueField]),
        closeValue: this._processEmptyValue(data[closeValueField]),
        openValue: this._processEmptyValue(data[openValueField]),
        reductionValue,
        tag: data[that.getTagField()],
        isReduction,
        data,
      };
    };
  },

  _parsePointStyle(style: ThemeValue, defaultColor: string, innerColor: string): PointStyle {
    const color = extractColor(style.color, true);
    return {
      stroke: color || defaultColor,
      'stroke-width': style.width,
      fill: color || innerColor,
    };
  },

  _getDefaultStyle(this: ChartSeries, options: ThemeValue): PointStyles {
    const that = this;
    const mainPointColor = extractColor(options.color, true) || that._options.mainSeriesColor;
    return {
      normal: that._parsePointStyle(options, mainPointColor, mainPointColor),
      hover: that._parsePointStyle(options.hoverStyle, mainPointColor, mainPointColor),
      selection: that._parsePointStyle(options.selectionStyle, mainPointColor, mainPointColor),
    };
  },

  _getReductionStyle(this: ChartSeries, options: ThemeValue): PointStyles {
    const that = this;
    const reductionColor = options.reduction.color;
    return {
      normal: that._parsePointStyle(
        { color: reductionColor, width: options.width, hatching: options.hatching },
        reductionColor,
        reductionColor,
      ),
      hover: that._parsePointStyle(options.hoverStyle, reductionColor, reductionColor),
      selection: that._parsePointStyle(options.selectionStyle, reductionColor, reductionColor),
    };
  },

  _createPointStyles(this: FinancialSeries, pointOptions: ThemeValue): FinancialPointStyles {
    const that = this;
    const { innerColor } = that._options;
    const styles = that._getDefaultStyle(pointOptions);

    const positiveStyle = _extend(true, {}, styles);
    const reductionStyle = that._getReductionStyle(pointOptions);
    const reductionPositiveStyle = _extend(true, {}, reductionStyle);

    positiveStyle.normal.fill = positiveStyle.hover.fill = innerColor;
    positiveStyle.selection.fill = innerColor;
    reductionPositiveStyle.normal.fill = reductionPositiveStyle.hover.fill = innerColor;
    reductionPositiveStyle.selection.fill = innerColor;

    return Object.assign(styles, {
      positive: positiveStyle,
      reduction: reductionStyle,
      reductionPositive: reductionPositiveStyle,
      labelColor: that._options.mainSeriesColor,
    });
  },

  _endUpdateData(this: ChartSeries): void {
    delete this._predefinedPointOptions;
  },

  _defaultAggregator: 'ohlc',

  _aggregators: {
    // eslint-disable-next-line spellcheck/spell-checker
    ohlc: (
      { intervalStart, intervalEnd, data }: AggregationInfo,
      series: ChartSeries,
    ): ThemeValue => {
      if (!data.length) {
        return;
      }
      let result: Record<string, ThemeValue> = {};
      const valueFields = series.getValueFields();
      const highValueField = valueFields[1];
      const lowValueField = valueFields[2];

      result[highValueField] = -Infinity;
      result[lowValueField] = Infinity;

      result = data.reduce<Record<string, ThemeValue>>((result, item) => {
        if (item[highValueField] !== null) {
          result[highValueField] = Math.max(result[highValueField], item[highValueField]);
        }
        if (item[lowValueField] !== null) {
          result[lowValueField] = Math.min(result[lowValueField], item[lowValueField]);
        }
        return result;
      }, result);
      result[valueFields[0]] = data[0][valueFields[0]];
      result[valueFields[3]] = data[data.length - 1][valueFields[3]];
      if (!isFinite(result[highValueField])) {
        result[highValueField] = null;
      }
      if (!isFinite(result[lowValueField])) {
        result[lowValueField] = null;
      }
      result[series.getArgumentField()] = series._getIntervalCenter(intervalStart, intervalEnd);

      return result;
    },
  },

  getValueFields(this: ChartSeries): string[] {
    const options = this._options;
    return [options.openValueField || 'open', options.highValueField || 'high', options.lowValueField || 'low', options.closeValueField || 'close'];
  },

  getArgumentField(this: ChartSeries): string {
    return this._options.argumentField || 'date';
  },

  _patchMarginOptions(this: ChartSeries, options: MarginOptions): MarginOptions {
    const pointOptions = this._getCreatingPointOptions();
    const { styles } = pointOptions;
    const border = [styles.normal, styles.hover, styles.selection]
      .reduce((max, style) => Math.max(max, style['stroke-width']), 0);

    options.size = DEFAULT_FINANCIAL_POINT_SIZE + border;
    options.sizePointNormalState = DEFAULT_FINANCIAL_POINT_SIZE;

    return options;
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | null | undefined {
    let oppositeCoord: number | null | undefined = null;
    const points = this.getVisiblePoints();

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      let tmpCoord;

      if (isArgument) {
        tmpCoord = p.vx === coord ? (Number(p.openY) + Number(p.closeY)) / 2 : undefined;
      } else {
        const coords = [Math.min(p.lowY, p.highY), Math.max(p.lowY, p.highY)];
        tmpCoord = coord >= coords[0] && coord <= coords[1] ? p.vx : undefined;
      }

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },

  usePointsToDefineAutoHiding(): boolean {
    return false;
  },
});

export const candlestick = _extend({}, stock, {

  _parsePointStyle(
    this: ChartSeries,
    style: ThemeValue,
    defaultColor: string,
    innerColor: string,
  ): PointStyle {
    const color = extractColor(style.color, true) || innerColor;
    const base: ReturnType<typeof stock._parsePointStyle> & { hatching?: unknown } = stock
      ._parsePointStyle.call(this, style, defaultColor, color);
    base.fill = color;
    base.hatching = style.hatching;
    return base;
  },
});
