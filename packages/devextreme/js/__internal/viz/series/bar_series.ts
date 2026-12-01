/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable @typescript-eslint/prefer-for-of */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { SeriesPoint as SeriesPointOptions } from '@js/common/charts';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes } from '@ts/viz/core/renderers/renderer';
import type { Coords } from '@ts/viz/core/types';
import type { MarginOptions } from '@ts/viz/core/utils';
import { convertPolarToXY, extractColor } from '@ts/viz/core/utils';

import { chart as areaChart } from './area_series';
import type {
  AnimatePointsFunction,
  ChartSeries,
  DrawPointOptions,
  PolarPairParams,
  PolarSeries,
  SeriesInstance,
  SeriesOptions,
} from './base_series';
import type { PointInstance as SeriesPoint, PointStyle, PointStyles } from './points/base_point';
import * as scatterSeries from './scatter_series';

const areaSeries = areaChart.area;
const chartSeries = scatterSeries.chart;
const polarSeries = scatterSeries.polar;

const _extend = extend;
const _each = each;

const baseBarSeriesMethods = {
  _createLegendState(styleOptions: ThemeValue, defaultColor: string): SvgAttributes {
    return {
      fill: extractColor(styleOptions.color) || defaultColor,
      hatching: styleOptions.hatching,
      filter: styleOptions.highlight,
    };
  },

  _getColorId: areaSeries._getColorId,

  _parsePointStyle(
    this: SeriesInstance,
    style: ThemeValue,
    defaultColor: string,
    defaultBorderColor: string,
  ): PointStyle {
    const color = extractColor(style.color) || defaultColor;
    const base = chartSeries._parsePointStyle.call(this, style, color, defaultBorderColor);
    base.fill = color;
    base.hatching = style.hatching;
    base.filter = style.highlight;
    base.dashStyle = style.border && style.border.dashStyle || 'solid';
    delete base.r;

    return base;
  },

  _applyMarkerClipRect(settings: SvgAttributes): void {
    settings['clip-path'] = null;
  },

  _setGroupsSettings(
    this: SeriesInstance,
    animationEnabled: boolean,
    firstDrawing: boolean,
  ): void {
    const that = this;
    let settings = {};
    chartSeries._setGroupsSettings.call(that, animationEnabled);
    if (animationEnabled && firstDrawing) {
      settings = this._getAffineCoordOptions();
    } else if (!animationEnabled) {
      settings = {
        scaleX: 1, scaleY: 1, translateX: 0, translateY: 0,
      };
    }
    that._markersGroup.attr(settings);
  },

  _drawPoint(this: SeriesInstance, options: DrawPointOptions): void {
    options.hasAnimation = options.hasAnimation && !options.firstDrawing;
    options.firstDrawing = false;
    chartSeries._drawPoint.call(this, options);
  },

  _getMainColor(this: SeriesInstance): ThemeValue {
    return this._options.mainSeriesColor;
  },

  _createPointStyles(this: SeriesInstance, pointOptions: SeriesOptions): PointStyles {
    const that = this;
    const mainColor = extractColor(pointOptions.color, true) || that._getMainColor();
    const colorId = pointOptions.color?.fillId;
    const hoverStyle = pointOptions.hoverStyle || {};
    const selectionStyle = pointOptions.selectionStyle || {};

    if (colorId) {
      that._turnOffHatching(hoverStyle, selectionStyle);
    }

    return {
      labelColor: mainColor,
      normal: that._parsePointStyle(pointOptions, mainColor, mainColor),
      hover: that._parsePointStyle(hoverStyle, colorId || mainColor, mainColor),
      selection: that._parsePointStyle(selectionStyle, colorId || mainColor, mainColor),
    };
  },

  _updatePointsVisibility(this: SeriesInstance): void {
    const visibility = this._options.visible;
    each(this._points, (_, point) => {
      point._options.visible = visibility;
    });
  },

  _getOptionsForPoint(this: SeriesInstance): SeriesPointOptions {
    return this._options;
  },

  _animate(this: SeriesInstance, firstDrawing?: boolean): void {
    const that = this;
    const complete = function (): void {
      that._animateComplete();
    };
    const animateFunc = function (drawnPoints: SeriesPoint[], complete: () => void): void {
      const lastPointIndex = drawnPoints.length - 1;
      _each(drawnPoints || [], (i, point) => {
        point.animate(i === lastPointIndex ? complete : undefined, point.getMarkerCoords());
      });
    };
    that._animatePoints(firstDrawing, complete, animateFunc);
  },

  getValueRangeInitialValue: areaSeries.getValueRangeInitialValue,

  _patchMarginOptions(this: SeriesInstance, options: MarginOptions): MarginOptions {
    options.checkInterval = !this.useAggregation()
      || this.getArgumentAxis()?.aggregatedPointBetweenTicks();
    return options;
  },

  _defaultAggregator: 'sum',

  _defineDrawingState(): void {},

  usePointsToDefineAutoHiding(): boolean {
    return false;
  },
};
const barSeries = _extend({}, chartSeries, baseBarSeriesMethods, {
  _getAffineCoordOptions(this: ChartSeries): SvgAttributes {
    const { rotated } = this._options;
    const direction = rotated ? 'X' : 'Y';
    const settings: SvgAttributes = {
      scaleX: rotated ? 0.001 : 1,
      scaleY: rotated ? 1 : 0.001,
    };

    settings[`translate${direction}`] = this.getValueAxis().getTranslator().translate('canvas_position_default');

    return settings;
  },

  _animatePoints(
    this: ChartSeries,
    firstDrawing: boolean | undefined,
    complete: () => void,
    animateFunc: AnimatePointsFunction,
  ): void {
    const that = this;
    that._markersGroup.animate({
      scaleX: 1, scaleY: 1, translateY: 0, translateX: 0,
    }, undefined, complete);
    if (!firstDrawing) {
      animateFunc(that._drawnPoints, complete);
    }
  },

  checkSeriesViewportCoord(this: ChartSeries, axis: AxisInstance, coord: number): boolean {
    if (!chartSeries.checkSeriesViewportCoord.call(this)) {
      return false;
    }
    if (axis.isArgumentAxis) {
      return true;
    }
    const translator = axis.getTranslator();
    const range = this.getViewport();
    const min = translator.translate(range.categories ? range.categories[0] : range.min);
    const max = translator.translate(
      range.categories ? range.categories[range.categories.length - 1] : range.max,
    );
    const { rotated } = this.getOptions();
    const { inverted } = axis.getOptions();

    return (rotated && !inverted) || (!rotated && inverted)
      ? coord >= min && coord <= max
      : coord >= max && coord <= min;
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | null | undefined {
    let oppositeCoord: number | null | undefined = null;
    const { rotated } = this._options;
    const isOpposite = !isArgument && !rotated || isArgument && rotated;
    const coordName = isOpposite ? 'vy' : 'vx';
    const oppositeCoordName = isOpposite ? 'vx' : 'vy';
    const points = this.getPoints();

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      let tmpCoord;

      if (isArgument) {
        tmpCoord = p.getCenterCoord()[coordName[1]] === coord ? p[oppositeCoordName] : undefined;
      } else {
        tmpCoord = p[coordName] === coord ? p[oppositeCoordName] : undefined;
      }

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },
});
const polarBarSeries = _extend({}, polarSeries, baseBarSeriesMethods, {
  _animatePoints(
    this: PolarSeries,
    firstDrawing: boolean | undefined,
    complete: () => void,
    animateFunc: AnimatePointsFunction,
  ): void {
    animateFunc(this._drawnPoints, complete);
  },
  _setGroupsSettings: chartSeries._setGroupsSettings,

  _drawPoint(this: PolarSeries, point: DrawPointOptions): void {
    chartSeries._drawPoint.call(this, point);
  },

  _parsePointStyle(
    this: PolarSeries,
    style: ThemeValue,
    defaultColor: string,
    defaultBorderColor: string,
  ): PointStyle {
    const base = baseBarSeriesMethods._parsePointStyle.call(
      this,
      style,
      defaultColor,
      defaultBorderColor,
    );
    base.opacity = style.opacity;
    return base;
  },
  _createGroups: chartSeries._createGroups,

  _setMarkerGroupSettings(this: PolarSeries): void {
    const that = this;
    const markersSettings = that._createPointStyles(that._getMarkerGroupOptions()).normal;

    markersSettings.class = 'dxc-markers';
    that._applyMarkerClipRect(markersSettings);
    const groupSettings = _extend({}, markersSettings);
    delete groupSettings.opacity; // T110796
    that._markersGroup.attr(groupSettings);
  },

  getSeriesPairCoord(
    this: PolarSeries,
    params: PolarPairParams,
    isArgument: boolean,
  ): Coords | null {
    let coords: Coords | null = null;
    const paramName = isArgument ? 'argument' : 'radius';
    const points = this.getVisiblePoints();
    const argAxis = this.getArgumentAxis();
    const startAngle = argAxis.getAngles()[0];

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const tmpPoint = _isDefined(p[paramName])
        && _isDefined(params[paramName])
        && p[paramName].valueOf() === params[paramName].valueOf()
        ? convertPolarToXY(
          argAxis.getCenter(),
          startAngle,
          -argAxis.getTranslatedAngle(p.angle),
          Number(p.radius),
        )
        : undefined;

      if (_isDefined(tmpPoint)) {
        coords = tmpPoint;
        break;
      }
    }

    return coords;
  },

  _createLegendState: areaSeries._createLegendState,
});

const chart = { bar: barSeries };
const polar = { bar: polarBarSeries };

export {
  chart,
  polar,
};
