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
  AggregationInfo, ChartSeries, FinancialSeries,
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
    const markersGroup = this._markersGroup;
    const styles = this._createPointStyles(this._getMarkerGroupOptions());
    const defaultStyle = _extend(styles.normal, { class: 'default-markers' });
    const defaultPositiveStyle = _extend(styles.positive.normal, { class: 'default-positive-markers' });
    const reductionStyle = _extend(styles.reduction.normal, { class: 'reduction-markers' });
    const reductionPositiveStyle = _extend(styles.reductionPositive.normal, { class: 'reduction-positive-markers' });
    const markerSettings = { class: 'dxc-markers' };

    this._applyMarkerClipRect(markerSettings);
    markersGroup.attr(markerSettings);
    this._createGroup('defaultMarkersGroup', markersGroup, markersGroup, defaultStyle);
    this._createGroup('reductionMarkersGroup', markersGroup, markersGroup, reductionStyle);
    this._createGroup('defaultPositiveMarkersGroup', markersGroup, markersGroup, defaultPositiveStyle);
    this._createGroup('reductionPositiveMarkersGroup', markersGroup, markersGroup, reductionPositiveStyle);
  },

  _setGroupsSettings(this: ChartSeries): void {
    scatterSeries._setGroupsSettings.call(this, false);
  },

  _getCreatingPointOptions(this: FinancialSeries): PointOptions {
    let creatingPointOptions = this._predefinedPointOptions;

    if (!creatingPointOptions) {
      const defaultPointOptions: FinancialPointOptions = this._getPointOptions();
      creatingPointOptions = _extend(
        true,
        { styles: {} },
        defaultPointOptions,
      );
      this._predefinedPointOptions = creatingPointOptions;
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
    }) && !Number.isNaN(data.highValue)
      && !Number.isNaN(data.lowValue);
  },

  _getPointDataSelector(this: ChartSeries): (data: ThemeValue) => PointData {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the switch below
    let level: string;
    const valueFields = this.getValueFields();
    const argumentField = this.getArgumentField();
    const openValueField = valueFields[0];
    const highValueField = valueFields[1];
    const lowValueField = valueFields[2];
    const closeValueField = valueFields[3];

    this.level = this._options.reduction.level;

    switch (_normalizeEnum(this.level)) {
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
        this.level = 'close';
        break;
    }

    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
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
        tag: data[this.getTagField()],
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
    const mainPointColor = extractColor(options.color, true) || this._options.mainSeriesColor;
    return {
      normal: this._parsePointStyle(options, mainPointColor, mainPointColor),
      hover: this._parsePointStyle(options.hoverStyle, mainPointColor, mainPointColor),
      selection: this._parsePointStyle(options.selectionStyle, mainPointColor, mainPointColor),
    };
  },

  _getReductionStyle(this: ChartSeries, options: ThemeValue): PointStyles {
    const reductionColor = options.reduction.color;
    return {
      normal: this._parsePointStyle(
        { color: reductionColor, width: options.width, hatching: options.hatching },
        reductionColor,
        reductionColor,
      ),
      hover: this._parsePointStyle(options.hoverStyle, reductionColor, reductionColor),
      selection: this._parsePointStyle(options.selectionStyle, reductionColor, reductionColor),
    };
  },

  _createPointStyles(this: FinancialSeries, pointOptions: ThemeValue): FinancialPointStyles {
    const { innerColor } = this._options;
    const styles = this._getDefaultStyle(pointOptions);

    const positiveStyle = _extend(true, {}, styles);
    const reductionStyle = this._getReductionStyle(pointOptions);
    const reductionPositiveStyle = _extend(true, {}, reductionStyle);

    positiveStyle.normal.fill = innerColor;
    positiveStyle.hover.fill = innerColor;
    positiveStyle.selection.fill = innerColor;
    reductionPositiveStyle.normal.fill = innerColor;
    reductionPositiveStyle.hover.fill = innerColor;
    reductionPositiveStyle.selection.fill = innerColor;

    return Object.assign(styles, {
      positive: positiveStyle,
      reduction: reductionStyle,
      reductionPositive: reductionPositiveStyle,
      labelColor: this._options.mainSeriesColor,
    });
  },

  _endUpdateData(this: ChartSeries): void {
    delete this._predefinedPointOptions;
  },

  _defaultAggregator: 'ohlc',

  _aggregators: {
    // eslint-disable-next-line spellcheck/spell-checker -- an aggregation method name
    ohlc: (
      { intervalStart, intervalEnd, data }: AggregationInfo,
      series: ChartSeries,
    ): ThemeValue => {
      if (!data.length) {
        return undefined;
      }
      let result: Record<string, ThemeValue> = {};
      const valueFields = series.getValueFields();
      const highValueField = valueFields[1];
      const lowValueField = valueFields[2];

      result[highValueField] = -Infinity;
      result[lowValueField] = Infinity;

      result = data.reduce<Record<string, ThemeValue>>((extremes, item) => {
        if (item[highValueField] !== null) {
          extremes[highValueField] = Math.max(extremes[highValueField], item[highValueField]);
        }
        if (item[lowValueField] !== null) {
          extremes[lowValueField] = Math.min(extremes[lowValueField], item[lowValueField]);
        }
        return extremes;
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

    for (const p of points) {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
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
