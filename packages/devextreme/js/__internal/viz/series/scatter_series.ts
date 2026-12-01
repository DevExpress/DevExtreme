/* eslint-disable operator-assignment */
/* eslint-disable no-self-compare */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable @typescript-eslint/prefer-for-of */
/* eslint-disable no-bitwise */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable radix */
/* eslint-disable default-case */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable no-restricted-syntax */
/* eslint-disable guard-for-in */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable consistent-return */
/* eslint-disable no-param-reassign */
/* eslint-disable no-multi-assign */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { SeriesPoint as SeriesPointOptions } from '@js/common/charts';
import { noop as _noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { each as _each } from '@ts/core/utils/iterator';
import { isDefined as _isDefined, isString as _isString } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { Coords } from '@ts/viz/core/types';
import type { MarginOptions } from '@ts/viz/core/utils';
import {
  convertXYToPolar, extractColor, map as _map, normalizeEnum as _normalizeEnum,
} from '@ts/viz/core/utils';

import type {
  AggregationInfo,
  AggregationMethod,
  ChartSeries,
  DrawPointOptions,
  PieSeries,
  PolarPairParams,
  PolarSeries,
  SeriesInstance,
  SeriesOptions,
  VisibleArea,
} from './base_series';
import type { SeriesRangeData } from './helpers/range_data_calculator';
import rangeCalculator from './helpers/range_data_calculator';
import type {
  PointData, PointInstance as SeriesPoint, PointOptions, PointStyle, PointStyles,
} from './points/base_point';

const math = Math;
const _abs = math.abs;
const _sqrt = math.sqrt;
const _max = math.max;

const DEFAULT_TRACKER_WIDTH = 12;
const DEFAULT_DURATION = 400;

const HIGH_ERROR = 'highError';
const LOW_ERROR = 'lowError';

const VARIANCE = 'variance';
const STANDARD_DEVIATION = 'stddeviation';
const STANDARD_ERROR = 'stderror';
const PERCENT = 'percent';
const FIXED = 'fixed';
const UNDEFINED = 'undefined';

const DISCRETE = 'discrete';
const LOGARITHMIC = 'logarithmic';
const DATETIME = 'datetime';

function sum(array: number[]): number {
  let result = 0;
  _each(array, (_, value) => {
    result += value;
  });
  return result;
}

function isErrorBarTypeCorrect(type: string): boolean {
  // TODO why UNDEFINED is here
  // return inArray(type, [FIXED, PERCENT, VARIANCE, STANDARD_DEVIATION, STANDARD_ERROR, UNDEFINED])
  // !== -1;
  return [FIXED, PERCENT, VARIANCE, STANDARD_DEVIATION, STANDARD_ERROR].includes(type);
}

function variance(array: number[], expectedValue: number): number {
  return (
    sum(_map(array, (value) => (value - expectedValue) * (value - expectedValue))) / array.length
  );
}

function calculateAvgErrorBars(
  result: ThemeValue,
  data: ThemeValue[],
  series: ChartSeries,
): ThemeValue {
  const errorBarsOptions = series.getOptions().valueErrorBar;
  const valueField = series.getValueFields()[0];
  const lowValueField = errorBarsOptions.lowValueField || LOW_ERROR;
  const highValueField = errorBarsOptions.highValueField || HIGH_ERROR;

  if (series.areErrorBarsVisible() && errorBarsOptions.type === undefined) {
    const fusionData = data.reduce<number[]>((result, item) => {
      if (_isDefined(item[lowValueField])) {
        result[0] += item[valueField] - item[lowValueField];
        result[1] += 1;
      }
      if (_isDefined(item[highValueField])) {
        result[2] += item[highValueField] - item[valueField];
        result[3] += 1;
      }

      return result;
    }, [0, 0, 0, 0]);

    if (fusionData[1]) {
      result[lowValueField] = result[valueField] - fusionData[0] / fusionData[1];
    }
    if (fusionData[2]) {
      result[highValueField] = result[valueField] + fusionData[2] / fusionData[3];
    }
  }

  return result;
}
function calculateSumErrorBars(
  result: ThemeValue,
  data: ThemeValue[],
  series: ChartSeries,
): ThemeValue {
  const errorBarsOptions = series.getOptions().valueErrorBar;
  const lowValueField = errorBarsOptions.lowValueField || LOW_ERROR;
  const highValueField = errorBarsOptions.highValueField || HIGH_ERROR;

  if (series.areErrorBarsVisible() && errorBarsOptions.type === undefined) {
    result[lowValueField] = 0;
    result[highValueField] = 0;
    result = data.reduce((result, item): ThemeValue => {
      result[lowValueField] += item[lowValueField];
      result[highValueField] += item[highValueField];

      return result;
    }, result);
  }

  return result;
}

function getMinMaxAggregator(
  compare: (value: ThemeValue, other: ThemeValue) => boolean,
): AggregationMethod {
  return ({ intervalStart, intervalEnd, data }, series): ThemeValue => {
    const valueField = series.getValueFields()[0];
    let targetData = data[0];

    targetData = data.reduce((result, item): ThemeValue => {
      const value = item[valueField];
      if (result[valueField] === null) {
        result = item;
      }
      if (value !== null && compare(value, result[valueField])) {
        return item;
      }
      return result;
    }, targetData);

    return _extend({}, targetData, {
      [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
    });
  };
}

function checkFields(
  data: PointData,
  fieldsToCheck: Record<string, string>,
  skippedFields: Record<string, number>,
): boolean {
  let allFieldsIsValid = true;

  for (const field in fieldsToCheck) {
    const isArgument = field === 'argument';
    if (isArgument || field === 'size' ? !_isDefined(data[field]) : data[field] === undefined) {
      const selector = fieldsToCheck[field];
      if (!isArgument) {
        skippedFields[selector] = (skippedFields[selector] || 0) + 1;
      }
      allFieldsIsValid = false;
    }
  }
  return allFieldsIsValid;
}

const baseScatterMethods = {
  _defaultDuration: DEFAULT_DURATION,

  _defaultTrackerWidth: DEFAULT_TRACKER_WIDTH,

  _applyStyle: _noop,

  _updateOptions: _noop,

  _parseStyle: _noop,

  _prepareSegment: _noop,

  _drawSegment: _noop,

  _appendInGroup(this: SeriesInstance): void {
    this._group.append(this._extGroups.seriesGroup);
  },

  _createLegendState(styleOptions: SeriesOptions, defaultColor: string): SvgAttributes {
    return {
      fill: extractColor(styleOptions.color, true) || defaultColor,
      hatching: styleOptions.hatching ? _extend({}, styleOptions.hatching, { direction: 'right' }) : undefined,
    };
  },

  _getColorId: _noop,

  _applyElementsClipRect(this: SeriesInstance, settings: SvgAttributes): void {
    settings['clip-path'] = this._paneClipRectID;
  },

  _applyMarkerClipRect(this: SeriesInstance, settings: SvgAttributes): void {
    settings['clip-path'] = this._forceClipping ? this._paneClipRectID : null;
  },

  _createGroup(
    this: SeriesInstance,
    groupName: string,
    parent: object,
    target?: SvgElementInstance,
    settings?: SvgAttributes,
  ): void {
    const group = parent[groupName] = parent[groupName] || this._renderer.g();
    target && group.append(target);
    settings && group.attr(settings);
  },

  _applyClearingSettings(this: SeriesInstance, settings: SvgAttributes): void {
    settings.opacity = null;
    settings.scale = null;
    if (this._options.rotated) {
      settings.translateX = null;
    } else {
      settings.translateY = null;
    }
  },

  _createGroups(this: SeriesInstance): void {
    const that = this;
    that._createGroup('_markersGroup', that, that._group);
    that._createGroup('_labelsGroup', that);
  },

  _setMarkerGroupSettings(this: SeriesInstance): void {
    const that = this;
    const settings = that._createPointStyles(that._getMarkerGroupOptions()).normal;
    settings.class = 'dxc-markers';
    settings.opacity = 1; // T172577
    that._applyMarkerClipRect(settings);
    that._markersGroup.attr(settings);
  },

  getVisibleArea(this: SeriesInstance): VisibleArea {
    return this._visibleArea;
  },

  areErrorBarsVisible(this: SeriesInstance): boolean | undefined {
    const errorBarOptions = this._options.valueErrorBar;
    return errorBarOptions && this._errorBarsEnabled() && errorBarOptions.displayMode !== 'none' && (isErrorBarTypeCorrect(_normalizeEnum(errorBarOptions.type)) || (_isDefined(errorBarOptions.lowValueField) || _isDefined(errorBarOptions.highValueField)));
  },

  groupPointsByCoords(
    this: SeriesInstance,
    rotated: boolean | undefined,
  ): (SeriesPoint | SeriesPoint[])[] {
    const cat: (SeriesPoint | SeriesPoint[])[] = [];

    _each(this.getVisiblePoints(), (_, p) => {
      const pointCoord = parseInt(String(rotated ? p.vy : p.vx));
      if (!cat[pointCoord]) {
        cat[pointCoord] = p;
      } else {
        Array.isArray(cat[pointCoord])
          ? cat[pointCoord].push(p)
          : (cat[pointCoord] = [cat[pointCoord], p]);
      }
    });

    return cat;
  },

  _createErrorBarGroup(this: SeriesInstance, animationEnabled: boolean): void {
    const that = this;
    const errorBarOptions = that._options.valueErrorBar;
    let settings;

    if (that.areErrorBarsVisible()) {
      settings = {
        class: 'dxc-error-bars',
        stroke: errorBarOptions.color,
        'stroke-width': errorBarOptions.lineWidth,
        opacity: animationEnabled ? 0.001 : errorBarOptions.opacity || 1,
        'stroke-linecap': 'square',
        sharp: true,
        'clip-path': that._forceClipping ? that._paneClipRectID : that._widePaneClipRectID,
      };
      that._createGroup('_errorBarGroup', that, that._group, settings);
    }
  },

  _setGroupsSettings(this: SeriesInstance | PieSeries, animationEnabled: boolean): void {
    const that = this;
    that._setMarkerGroupSettings();
    that._setLabelGroupSettings(animationEnabled);
    that._createErrorBarGroup(animationEnabled);
  },

  _getCreatingPointOptions(this: SeriesInstance): PointOptions {
    const that = this;
    let defaultPointOptions: PointOptions;
    let creatingPointOptions = that._predefinedPointOptions;
    let normalStyle: PointStyle | Record<string, never>;
    if (!creatingPointOptions) {
      defaultPointOptions = that._getPointOptions();
      that._predefinedPointOptions = creatingPointOptions = _extend(
        true,
        { styles: {} },
        defaultPointOptions,
      );
      normalStyle = defaultPointOptions.styles && defaultPointOptions.styles.normal || {};

      creatingPointOptions.styles = creatingPointOptions.styles || {};
      creatingPointOptions.styles.normal = {
        'stroke-width': normalStyle['stroke-width'],
        r: normalStyle.r,
        opacity: normalStyle.opacity,
      };
    }

    return creatingPointOptions;
  },

  _getPointOptions(this: SeriesInstance): PointOptions {
    return this._parsePointOptions(this._preparePointOptions(), this._options.label);
  },

  _getOptionsForPoint(this: SeriesInstance): SeriesPointOptions {
    return this._options.point;
  },

  _parsePointStyle(
    style: ThemeValue,
    defaultColor: string,
    defaultBorderColor: string,
    defaultSize?: number,
  ): PointStyle {
    const border = style.border || {};
    const sizeValue = style.size !== undefined ? style.size : defaultSize;
    return {
      fill: extractColor(style.color, true) || defaultColor,
      stroke: border.color || defaultBorderColor,
      'stroke-width': border.visible ? border.width : 0,
      r: sizeValue / 2 + (border.visible && sizeValue !== 0 ? ~~(border.width / 2) || 0 : 0),
    };
  },

  _createPointStyles(this: SeriesInstance, pointOptions: SeriesPointOptions): PointStyles {
    const that = this;
    const mainPointColor = extractColor(pointOptions.color, true) || that._options.mainSeriesColor;
    const containerColor = that._options.containerBackgroundColor;
    const normalStyle = that._parsePointStyle(pointOptions, mainPointColor, mainPointColor);

    normalStyle.visibility = pointOptions.visible ? 'visible' : 'hidden';

    return {
      labelColor: mainPointColor,
      normal: normalStyle,
      hover: that._parsePointStyle(
        pointOptions.hoverStyle,
        containerColor,
        mainPointColor,
        pointOptions.size,
      ),
      selection: that._parsePointStyle(
        pointOptions.selectionStyle,
        containerColor,
        mainPointColor,
        pointOptions.size,
      ),
    };
  },

  _checkData(
    this: SeriesInstance | PieSeries,
    data: PointData,
    skippedFields?: Record<string, number>,
    fieldsToCheck?: Record<string, string>,
  ): boolean {
    fieldsToCheck = fieldsToCheck || { value: this.getValueFields()[0] };
    fieldsToCheck.argument = this.getArgumentField();
    return checkFields(data, fieldsToCheck, skippedFields || {}) && data.value === data.value;
  },

  getArgumentRangeInitialValue(
    this: SeriesInstance,
  ): { min: ThemeValue; max: ThemeValue } | undefined {
    const points = this.getPoints();

    if (this.useAggregation() && points.length) {
      return {
        min: points[0].aggregationInfo?.intervalStart,
        max: points[points.length - 1].aggregationInfo?.intervalEnd,
      };
    }

    return undefined;
  },

  getValueRangeInitialValue(): undefined {
    return undefined;
  },

  _getRangeData(this: ChartSeries): SeriesRangeData {
    return rangeCalculator.getRangeData(this);
  },

  _getPointDataSelector(this: SeriesInstance): (data: ThemeValue) => PointData {
    const valueField = this.getValueFields()[0];
    const argumentField = this.getArgumentField();
    const tagField = this.getTagField();
    const areErrorBarsVisible = this.areErrorBarsVisible();
    let lowValueField;
    let highValueField;

    if (areErrorBarsVisible) {
      const errorBarOptions = this._options.valueErrorBar;
      lowValueField = errorBarOptions.lowValueField || LOW_ERROR;
      highValueField = errorBarOptions.highValueField || HIGH_ERROR;
    }

    return (data): PointData => {
      const pointData: PointData = {
        value: this._processEmptyValue(data[valueField]),
        argument: data[argumentField],
        tag: data[tagField],
        data,
      };

      if (areErrorBarsVisible) {
        pointData.lowError = data[lowValueField];
        pointData.highError = data[highValueField];
      }
      return pointData;
    };
  },

  _errorBarsEnabled(this: SeriesInstance): boolean {
    return (
      this.valueAxisType !== DISCRETE
      && this.valueAxisType !== LOGARITHMIC
      && this.valueType !== DATETIME
    );
  },

  _drawPoint(this: SeriesInstance | PieSeries, options: DrawPointOptions): void {
    const { point } = options;

    if (point.isInVisibleArea()) {
      point.clearVisibility();
      point.draw(this._renderer, options.groups, options.hasAnimation, options.firstDrawing);
      this._drawnPoints.push(point);
    } else {
      point.setInvisibility();
    }
  },

  _animateComplete(this: SeriesInstance): void {
    const that = this;
    const animationSettings = { duration: that._defaultDuration };

    that._labelsGroup && that._labelsGroup.animate({ opacity: 1 }, animationSettings);
    that._errorBarGroup
      && that._errorBarGroup.animate(
        { opacity: that._options.valueErrorBar.opacity || 1 },
        animationSettings,
      );
  },

  _animate(this: SeriesInstance): void {
    const that = this;
    const lastPointIndex = that._drawnPoints.length - 1;

    _each(that._drawnPoints || [], (i, p) => {
      p.animate(
        i === lastPointIndex
          ? (): void => {
            that._animateComplete();
          }
          : undefined,
        { translateX: p.x, translateY: p.y },
      );
    });
  },

  _getIntervalCenter(
    this: ChartSeries,
    intervalStart: ThemeValue,
    intervalEnd: ThemeValue,
  ): ThemeValue {
    const argAxis = this.getArgumentAxis();
    const axisOptions = argAxis.getOptions();

    if (argAxis.aggregatedPointBetweenTicks()) {
      return intervalStart;
    }

    return axisOptions.type !== 'discrete'
      ? argAxis.getVisualRangeCenter({ minVisible: intervalStart, maxVisible: intervalEnd }, true)
      : intervalStart;
  },

  _defaultAggregator: 'avg',

  _aggregators: {
    avg({ data, intervalStart, intervalEnd }: AggregationInfo, series: ChartSeries): ThemeValue {
      if (!data.length) {
        return;
      }
      const valueField = series.getValueFields()[0];
      const aggregationResult = data.reduce<number[]>((result, item) => {
        const value = item[valueField];
        if (_isDefined(value)) {
          result[0] += value;
          result[1] += 1;
        } else if (value === null) {
          result[2] += 1;
        }

        return result;
      }, [0, 0, 0]);

      return calculateAvgErrorBars(
        {
          [valueField]:
            aggregationResult[2] === data.length
              ? null
              : aggregationResult[0] / aggregationResult[1],
          [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
        },
        data,
        series,
      );
    },

    sum({ intervalStart, intervalEnd, data }: AggregationInfo, series: ChartSeries): ThemeValue {
      if (!data.length) {
        return;
      }

      const valueField = series.getValueFields()[0];
      const aggregationResult = data.reduce<number[]>((result, item) => {
        const value = item[valueField];
        if (value !== undefined) {
          result[0] += value;
        }
        if (value === null) {
          result[1] += 1;
        } else if (value === undefined) {
          result[2] += 1;
        }
        return result;
      }, [0, 0, 0]);

      let value: number | null = aggregationResult[0];

      if (aggregationResult[1] === data.length) {
        value = null;
      }

      if (aggregationResult[2] === data.length) {
        return;
      }

      return calculateSumErrorBars({
        [valueField]: value,
        [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
      }, data, series);
    },

    count({ data, intervalStart, intervalEnd }: AggregationInfo, series: ChartSeries): ThemeValue {
      const valueField = series.getValueFields()[0];

      return {
        [series.getArgumentField()]: series._getIntervalCenter(intervalStart, intervalEnd),
        [valueField]: data.filter((i) => i[valueField] !== undefined).length,
      };
    },

    min: getMinMaxAggregator((a, b) => a < b),
    max: getMinMaxAggregator((a, b) => a > b),
  },

  _endUpdateData(this: SeriesInstance): void {
    delete this._predefinedPointOptions;
  },

  getArgumentField(this: SeriesInstance): string {
    return this._options.argumentField || 'arg';
  },

  getValueFields(this: SeriesInstance): string[] {
    const options = this._options;
    const errorBarsOptions = options.valueErrorBar;
    const valueFields = [options.valueField || 'val'];
    let lowValueField;
    let highValueField;

    if (errorBarsOptions) {
      lowValueField = errorBarsOptions.lowValueField;
      highValueField = errorBarsOptions.highValueField;
      _isString(lowValueField) && valueFields.push(lowValueField);
      _isString(highValueField) && valueFields.push(highValueField);
    }
    return valueFields;
  },

  _calculateErrorBars(this: SeriesInstance, data: PointData[]): void {
    if (!this.areErrorBarsVisible()) {
      return;
    }

    const that = this;
    const options = that._options;
    const errorBarsOptions = options.valueErrorBar;
    const errorBarType = _normalizeEnum(errorBarsOptions.type);
    let floatErrorValue = parseFloat(String(errorBarsOptions.value));
    const valueField = that.getValueFields()[0];
    let value;
    const lowValueField = errorBarsOptions.lowValueField || LOW_ERROR;
    const highValueField = errorBarsOptions.highValueField || HIGH_ERROR;
    let valueArray;
    let valueArrayLength;
    let meanValue;
    let processDataItem;
    const addSubError = function (_i: number, item: PointData): void {
      value = item.value;
      item.lowError = value - floatErrorValue;
      item.highError = value + floatErrorValue;
    };

    switch (errorBarType) {
      case FIXED:
        processDataItem = addSubError;
        break;
      case PERCENT:
        processDataItem = function (_: number, item: PointData): void {
          value = item.value;
          const error = value * floatErrorValue / 100;
          item.lowError = value - error;
          item.highError = value + error;
        };
        break;
      case UNDEFINED: // TODO: rework this
        processDataItem = function (_: number, item: PointData): void {
          item.lowError = item.data[lowValueField];
          item.highError = item.data[highValueField];
        };
        break;
      default:
        valueArray = _map(data, (item): ThemeValue => (_isDefined(item.data[valueField])
          ? item.data[valueField]
          : null));
        valueArrayLength = valueArray.length;
        floatErrorValue = floatErrorValue || 1;
        switch (errorBarType) {
          case VARIANCE:
            floatErrorValue = variance(valueArray, sum(valueArray) / valueArrayLength)
              * floatErrorValue;
            processDataItem = addSubError;
            break;
          case STANDARD_DEVIATION:
            meanValue = sum(valueArray) / valueArrayLength;
            floatErrorValue = _sqrt(variance(valueArray, meanValue)) * floatErrorValue;
            processDataItem = function (_: number, item: PointData): void {
              item.lowError = meanValue - floatErrorValue;
              item.highError = meanValue + floatErrorValue;
            };
            break;
          case STANDARD_ERROR:
            floatErrorValue = _sqrt(
              variance(valueArray, sum(valueArray) / valueArrayLength)
                  / valueArrayLength,
            ) * floatErrorValue;
            processDataItem = addSubError;
            break;
        }
    }

    processDataItem && _each(data, processDataItem);
  },

  _patchMarginOptions(this: SeriesInstance, options: MarginOptions): MarginOptions {
    const pointOptions = this._getCreatingPointOptions();
    const { styles } = pointOptions;
    const maxSize = [styles.normal, styles.hover, styles.selection]
      .reduce((max, style) => _max(max, Number(style.r) * 2 + style['stroke-width']), 0);

    options.size = pointOptions.visible ? maxSize : 0;
    options.sizePointNormalState = pointOptions.visible
      ? Number(styles.normal.r) * 2 + styles.normal['stroke-width']
      : 2;

    return options;
  },

  usePointsToDefineAutoHiding(this: SeriesInstance): boolean {
    return !!this._getOptionsForPoint().visible;
  },
};

const chart = _extend({}, baseScatterMethods, {
  drawTrackers(this: ChartSeries): void {
    const that = this;
    let trackers;
    let trackersGroup;
    const segments = that._segments || [];
    const { rotated } = that._options;

    if (!that.isVisible()) {
      return;
    }

    if (segments.length) {
      trackers = that._trackers = that._trackers || [];
      trackersGroup = that._trackersGroup = (that._trackersGroup || that._renderer.g().attr({
        fill: 'gray',
        opacity: 0.001,
        stroke: 'gray',
        class: 'dxc-trackers',
      })).attr({ 'clip-path': this._paneClipRectID || null }).append(that._group);

      _each(segments, (i, segment) => {
        if (!trackers[i]) {
          trackers[i] = that._drawTrackerElement(segment).data({ 'chart-data-series': that }).append(trackersGroup);
        } else {
          that._updateTrackerElement(segment, trackers[i]);
        }
      });
    }

    that._trackersTranslator = that.groupPointsByCoords(rotated);
  },

  _checkAxisVisibleAreaCoord(this: ChartSeries, isArgument: boolean, coord: ThemeValue): boolean {
    const axis = isArgument ? this.getArgumentAxis() : this.getValueAxis();
    const visibleArea = axis.getVisibleArea();

    return _isDefined(coord) && visibleArea[0] <= coord && visibleArea[1] >= coord;
  },

  checkSeriesViewportCoord(
    this: ChartSeries,
    axis?: AxisInstance,
    coord?: number,
  ): number | boolean {
    return this.getPoints().length && this.isVisible();
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | null | undefined {
    let oppositeCoord: number | null | undefined = null;
    const isOpposite = !isArgument && !this._options.rotated || isArgument && this._options.rotated;
    const coordName = !isOpposite ? 'vx' : 'vy';
    const oppositeCoordName = !isOpposite ? 'vy' : 'vx';
    const points = this.getVisiblePoints();

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const tmpCoord = p[coordName] === coord ? p[oppositeCoordName] : undefined;

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },

  _getNearestPoints(point: SeriesPoint, nextPoint: SeriesPoint): SeriesPoint[] {
    return [point, nextPoint];
  },

  _getBezierPoints(): SeriesPoint[] {
    return [];
  },

  _getNearestPointsByCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): SeriesPoint[][] {
    const that = this;
    const { rotated } = that.getOptions();
    const isOpposite = !isArgument && !rotated || isArgument && rotated;
    const coordName = isOpposite ? 'vy' : 'vx';
    const allPoints = that.getPoints();
    const bezierPoints = that._getBezierPoints();
    const nearestPoints: SeriesPoint[][] = [];

    if (allPoints.length > 1) {
      allPoints.forEach((point, i) => {
        const nextPoint = allPoints[i + 1];
        if (nextPoint && (point[coordName] <= coord && nextPoint[coordName] >= coord
                        || point[coordName] >= coord && nextPoint[coordName] <= coord)) {
          nearestPoints.push(that._getNearestPoints(point, nextPoint, bezierPoints));
        }
      });
    } else {
      nearestPoints.push([allPoints[0], allPoints[0]]);
    }

    return nearestPoints;
  },

  getNeighborPoint(this: SeriesInstance, x: number, y: number): SeriesPoint | null {
    let pCoord = this._options.rotated ? y : x;
    let nCoord = pCoord;
    const cat = this._trackersTranslator;
    let point: SeriesPoint | SeriesPoint[] | null | undefined = null;
    let minDistance: number;
    const oppositeCoord = this._options.rotated ? x : y;
    const oppositeCoordName = this._options.rotated ? 'vx' : 'vy';

    if (this.isVisible() && cat) {
      point = cat[pCoord];
      do {
        point = cat[nCoord] || cat[pCoord];
        pCoord -= 1;
        nCoord += 1;
      } while ((pCoord >= 0 || nCoord < cat.length) && !point);

      if (Array.isArray(point)) {
        minDistance = _abs(point[0][oppositeCoordName] - oppositeCoord);
        _each(point, (i, p) => {
          const distance = _abs(p[oppositeCoordName] - oppositeCoord);
          if (minDistance >= distance) {
            minDistance = distance;
            point = p;
          }
        });
      }
    }

    // @ts-expect-error a group of points at one coordinate is replaced by its nearest point above
    return point;
  },

  _applyVisibleArea(this: ChartSeries): void {
    const that = this;
    const { rotated } = that._options;
    const visibleX = (rotated ? that.getValueAxis() : that.getArgumentAxis()).getVisibleArea();
    const visibleY = (rotated ? that.getArgumentAxis() : that.getValueAxis()).getVisibleArea();

    that._visibleArea = {
      minX: visibleX[0],
      maxX: visibleX[1],
      minY: visibleY[0],
      maxY: visibleY[1],
    };
  },

  getPointCenterByArg(this: SeriesInstance, arg: ThemeValue): Coords | undefined {
    const point = this.getPointsByArg(arg)[0];
    return point ? point.getCenterCoord() : undefined;
  },
});

const polar = _extend({}, baseScatterMethods, {
  drawTrackers(this: PolarSeries): void {
    chart.drawTrackers.call(this);
    const cat = this._trackersTranslator;
    let index;

    if (!this.isVisible()) {
      return;
    }
    _each(cat, (i, category) => {
      if (category) {
        index = i;
        return false;
      }

      return undefined;
    });

    // @ts-expect-error drawTrackers() fills the translator of a visible series
    cat[index + 360] = cat[index];
  },

  getNeighborPoint(this: PolarSeries, x: number, y: number): SeriesPoint | null {
    const pos = convertXYToPolar(this.getValueAxis().getCenter(), x, y);
    return chart.getNeighborPoint.call(this, pos.phi, pos.r);
  },

  _applyVisibleArea(this: PolarSeries): void {
    const that = this;
    const canvas = that.getValueAxis().getCanvas();
    that._visibleArea = {
      minX: canvas.left,
      maxX: canvas.width - canvas.right,
      minY: canvas.top,
      maxY: canvas.height - canvas.bottom,
    };
  },

  getSeriesPairCoord(
    this: PolarSeries,
    params: PolarPairParams,
    isArgument: boolean,
  ): Coords | null {
    let coords: Coords | null = null;
    const paramName = isArgument ? 'argument' : 'radius';
    const points = this.getVisiblePoints();

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const tmpPoint = _isDefined(p[paramName])
        && _isDefined(params[paramName])
        && p[paramName].valueOf() === params[paramName].valueOf()
        ? { x: p.x, y: p.y }
        : undefined;

      if (_isDefined(tmpPoint)) {
        coords = tmpPoint;
        break;
      }
    }

    return coords;
  },
});

export {
  chart,
  polar,
};
