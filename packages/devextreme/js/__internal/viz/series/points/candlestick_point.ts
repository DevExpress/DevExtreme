/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable no-nested-ternary */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable consistent-return */
/* eslint-disable @typescript-eslint/no-unused-expressions */

import { paintedColor } from '@ts/core/utils/css_variables';
import { extend as _extend } from '@ts/core/utils/extend';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { BBox, Coords } from '@ts/viz/core/types';
import barPoint from '@ts/viz/series/points/bar_point';
import type {
  ChartPoint,
  CorrectOptions,
  CrosshairData,
  DrawnPoint,
  FinancialPoint,
  MarkersGroup,
  PointData,
  PointFormatObject,
  TooltipParams,
} from '@ts/viz/series/points/base_point';
import type { LabelPointPosition } from '@ts/viz/series/points/label';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const _math = Math;
const _abs = _math.abs;
const _min = _math.min;
const _max = _math.max;
const _round = _math.round;

const DEFAULT_FINANCIAL_TRACKER_MARGIN = 2;

export default _extend({}, barPoint, {
  _getContinuousPoints(
    this: ChartPoint,
    openCoord: number,
    closeCoord: number,
  ): (number | null)[] {
    const that = this;
    const { x } = that;
    const createPoint = that._options.rotated
      ? function (x: number, y: number | null): (number | null)[] {
        return [y, x];
      }
      : function (x: number, y: number | null): (number | null)[] {
        return [x, y];
      };
    const { width } = that;
    const highCoord = that.highY;
    const max = _abs(highCoord - openCoord) < _abs(highCoord - closeCoord) ? openCoord : closeCoord;
    const min = max === closeCoord ? openCoord : closeCoord;
    let points: (number | null)[];

    if (min === max) {
      points = createPoint(x, that.highY)
        .concat(createPoint(x, that.lowY))
        .concat(createPoint(x, that.closeY))
        .concat(createPoint(x - width / 2, that.closeY))
        .concat(createPoint(x + width / 2, that.closeY))
        .concat(createPoint(x, that.closeY));
    } else {
      points = createPoint(x, that.highY)
        .concat(createPoint(x, max))
        .concat(createPoint(x + width / 2, max))
        .concat(createPoint(x + width / 2, min))
        .concat(createPoint(x, min))
        .concat(createPoint(x, that.lowY))
        .concat(createPoint(x, min))
        .concat(createPoint(x - width / 2, min))
        .concat(createPoint(x - width / 2, max))
        .concat(createPoint(x, max));
    }

    return points;
  },

  _getCrockPoints(this: ChartPoint, y: number | null): (number | null)[] {
    const that = this;
    const { x } = that;
    const createPoint = that._options.rotated
      ? function (x: number, y: number | null): (number | null)[] {
        return [y, x];
      }
      : function (x: number, y: number | null): (number | null)[] {
        return [x, y];
      };
    return createPoint(x, that.highY)
      .concat(createPoint(x, that.lowY))
      .concat(createPoint(x, y))
      .concat(createPoint(x - that.width / 2, y))
      .concat(createPoint(x + that.width / 2, y))
      .concat(createPoint(x, y));
  },

  _getPoints(this: ChartPoint): (number | null)[] {
    const that = this;
    let points: (number | null)[];
    const closeCoord = that.closeY;
    const openCoord = that.openY;

    if (closeCoord !== null && openCoord !== null) {
      points = that._getContinuousPoints(openCoord, closeCoord);
    } else if (openCoord === closeCoord) {
      points = [that.x, that.highY, that.x, that.lowY];
    } else {
      points = that._getCrockPoints(openCoord !== null ? openCoord : closeCoord);
    }

    return points;
  },

  getColor(this: FinancialPoint): string {
    const that = this;
    const element = that.series.getRenderer?.()?.root?.element;

    return that._isReduction
      ? paintedColor(that._options.reduction.color, element)
      : paintedColor(that._styles.normal.stroke, element) || that.series.getColor();
  },

  _drawMarkerInGroup(
    this: ChartPoint,
    group: SvgElementInstance | undefined,
    attributes: SvgAttributes,
    renderer: RendererInstance,
  ): void {
    const that = this;
    that.graphic = renderer.path(that._getPoints(), 'area').attr({ 'stroke-linecap': 'square' }).attr(attributes).data({ 'chart-data-point': that })
      .sharp()
      .append(group);
  },

  _fillStyle(this: FinancialPoint): void {
    const that = this;
    const { styles } = that._options;
    if (that._isReduction && that._isPositive) {
      that._styles = styles.reductionPositive;
    } else if (that._isReduction) {
      that._styles = styles.reduction;
    } else if (that._isPositive) {
      that._styles = styles.positive;
    } else {
      that._styles = styles;
    }
  },

  _getMinTrackerWidth(this: ChartPoint): number {
    return 2 + 2 * this._styles.normal['stroke-width'];
  },

  correctCoordinates(this: ChartPoint, correctOptions: CorrectOptions): void {
    const minWidth = this._getMinTrackerWidth();
    const maxWidth = 10;
    let { width } = correctOptions;
    width = width < minWidth ? minWidth : width > maxWidth ? maxWidth : width;

    this.width = width + (width % 2);
    this.xCorrection = correctOptions.offset;
  },

  _getMarkerGroup(this: FinancialPoint, group: MarkersGroup): SvgElementInstance | undefined {
    const that = this;
    let markerGroup: SvgElementInstance | undefined;

    if (that._isReduction && that._isPositive) {
      markerGroup = group.reductionPositiveMarkersGroup;
    } else if (that._isReduction) {
      markerGroup = group.reductionMarkersGroup;
    } else if (that._isPositive) {
      markerGroup = group.defaultPositiveMarkersGroup;
    } else {
      markerGroup = group.defaultMarkersGroup;
    }

    return markerGroup;
  },

  _drawMarker(this: ChartPoint, renderer: RendererInstance, group: MarkersGroup): void {
    this._drawMarkerInGroup(this._getMarkerGroup(group), this._getStyle(), renderer);
  },

  _getSettingsForTracker(this: ChartPoint): BBox {
    const that = this;
    let { highY, lowY } = that;
    const { rotated } = that._options;
    let x;
    let y;
    let width;
    let height;

    if (highY === lowY) {
      highY = rotated
        ? highY + DEFAULT_FINANCIAL_TRACKER_MARGIN
        : highY - DEFAULT_FINANCIAL_TRACKER_MARGIN;
      lowY = rotated
        ? lowY - DEFAULT_FINANCIAL_TRACKER_MARGIN
        : lowY + DEFAULT_FINANCIAL_TRACKER_MARGIN;
    }

    if (rotated) {
      x = _min(lowY, highY);
      y = that.x - that.width / 2;
      width = _abs(lowY - highY);
      height = that.width;
    } else {
      x = that.x - that.width / 2;
      y = _min(lowY, highY);
      width = that.width;
      height = _abs(lowY - highY);
    }

    return {
      x,
      y,
      width,
      height,
    };
  },

  _getGraphicBBox(this: ChartPoint, location?: LabelPointPosition): BBox {
    const that = this;
    const { rotated } = that._options;
    const { x, width } = that;
    let { lowY, highY } = that;

    if (location) {
      const valVisibleArea = that.series.getValueAxis().getVisibleArea();
      highY = that._truncateCoord(highY, valVisibleArea);
      lowY = that._truncateCoord(lowY, valVisibleArea);
    }
    const bBox = {
      x: !rotated ? x - _round(width / 2) : lowY,
      y: !rotated ? highY : x - _round(width / 2),
      width: !rotated ? width : highY - lowY,
      height: !rotated ? lowY - highY : width,
    };

    if (location) {
      const isTop = location === 'top';
      if (!this._options.rotated) {
        bBox.y = isTop ? bBox.y : bBox.y + bBox.height;
        bBox.height = 0;
      } else {
        bBox.x = isTop ? bBox.x + bBox.width : bBox.x;
        bBox.width = 0;
      }
    }

    return bBox;
  },

  getTooltipParams(this: ChartPoint, location?: string): TooltipParams | undefined {
    const that = this;
    if (that.graphic) {
      const minValue = _min(that.lowY, that.highY);
      const maxValue = _max(that.lowY, that.highY);
      const visibleArea = that._getVisibleArea();
      const { rotated } = that._options;
      const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
      const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
      const min = _max(minVisible, minValue);
      const max = _min(maxVisible, maxValue);

      const centerCoord: TooltipParams = that.getCenterCoord();

      if (location === 'edge') {
        centerCoord[rotated ? 'x' : 'y'] = rotated ? max : min;
      }

      centerCoord.offset = 0;
      return centerCoord;
    }
    return undefined;
  },
  getCenterCoord(this: ChartPoint): Coords | undefined {
    if (this.graphic) {
      const that = this;
      let x;
      let y;
      const minValue = _min(that.lowY, that.highY);
      const maxValue = _max(that.lowY, that.highY);
      const visibleArea = that._getVisibleArea();
      const { rotated } = that._options;
      const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
      const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
      const min = _max(minVisible, minValue);
      const max = _min(maxVisible, maxValue);
      const center = min + (max - min) / 2;

      if (rotated) {
        y = that.x;
        x = center;
      } else {
        x = that.x;
        y = center;
      }

      return { x, y };
    }

    return undefined;
  },

  hasValue(this: ChartPoint): boolean {
    return this.highValue !== null && this.lowValue !== null;
  },

  hasCoords(this: ChartPoint): boolean {
    return this.x !== null && this.lowY !== null && this.highY !== null;
  },

  _translate(this: ChartPoint): void {
    const valTranslator = this._getValTranslator();
    const x = this._getArgTranslator().translate(this.argument);

    this.x = x === null ? x : x + (this.xCorrection || 0);
    this.vx = this.x;
    this.vy = this.x;
    this.openY = this.openValue !== null ? valTranslator.translate(this.openValue) : null;
    this.highY = valTranslator.translate(this.highValue);
    this.lowY = valTranslator.translate(this.lowValue);
    this.closeY = this.closeValue !== null ? valTranslator.translate(this.closeValue) : null;

    const minValue = Math.min(this.lowY, this.highY);
    const height = Math.abs(this.lowY - this.highY);

    if (this._options.rotated) {
      this._calculateVisibility(minValue, this.x, height, 0);
    } else {
      this._calculateVisibility(this.x, minValue, 0, height);
    }
  },

  getCrosshairData(this: ChartPoint, x: number, y: number): CrosshairData {
    const that = this;
    const { rotated } = that._options;
    const origY = rotated ? x : y;
    let yValue: number | null;
    const { argument } = that;
    let coords: CrosshairData;
    let coord = 'low';

    if (_abs(that.lowY - origY) < _abs(Number(that.closeY) - origY)) {
      yValue = that.lowY;
    } else {
      yValue = that.closeY;
      coord = 'close';
    }

    if (_abs(Number(yValue) - origY) >= _abs(Number(that.openY) - origY)) {
      yValue = that.openY;
      coord = 'open';
    }

    if (_abs(Number(yValue) - origY) >= _abs(that.highY - origY)) {
      yValue = that.highY;
      coord = 'high';
    }

    if (rotated) {
      coords = {
        y: that.vy,
        x: yValue,
        xValue: that[`${coord}Value`],
        yValue: argument,
      };
    } else {
      coords = {
        x: that.vx,
        y: yValue,
        xValue: argument,
        yValue: that[`${coord}Value`],
      };
    }

    coords.axis = that.series.axis;

    return coords;
  },

  _updateData(this: ChartPoint, data: PointData): void {
    const that = this;
    const label = that._label;
    const reductionColor = this._options.reduction.color;

    that.initialValue = data.reductionValue;
    that.value = that.initialValue;
    that.originalValue = data.value;

    that.originalLowValue = data.lowValue;
    that.lowValue = that.originalLowValue;

    that.originalHighValue = data.highValue;
    that.highValue = that.originalHighValue;

    that.originalOpenValue = data.openValue;
    that.openValue = that.originalOpenValue;

    that.originalCloseValue = data.closeValue;
    that.closeValue = that.originalCloseValue;

    that._isPositive = data.openValue < data.closeValue;
    that._isReduction = data.isReduction;

    if (that._isReduction) {
      label.setColor(reductionColor);
    }
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
    group?: MarkersGroup,
  ): void {
    const that = this;
    const { graphic } = that;

    graphic.attr({ points: that._getPoints() }).smartAttr(style).sharp();
    group && graphic.append(that._getMarkerGroup(group));
  },

  _getLabelFormatObject(this: ChartPoint): PointFormatObject {
    const that = this;
    return {
      openValue: that.openValue,
      highValue: that.highValue,
      lowValue: that.lowValue,
      closeValue: that.closeValue,
      reductionValue: that.initialValue,
      argument: that.initialArgument,
      value: that.initialValue,
      seriesName: that.series.name,
      originalOpenValue: that.originalOpenValue,
      originalCloseValue: that.originalCloseValue,
      originalLowValue: that.originalLowValue,
      originalHighValue: that.originalHighValue,
      originalArgument: that.originalArgument,
      point: that,
    };
  },

  _getFormatObject(this: ChartPoint, tooltip: TooltipInstance): PointFormatObject {
    const that = this;
    const highValue = tooltip.formatValue(that.highValue);
    const openValue = tooltip.formatValue(that.openValue);
    const closeValue = tooltip.formatValue(that.closeValue);
    const lowValue = tooltip.formatValue(that.lowValue);
    const symbolMethods = symbolPoint;
    const formatObject = symbolMethods._getFormatObject.call(that, tooltip);

    return _extend({}, formatObject, {
      valueText: `h: ${highValue}${openValue !== '' ? ` o: ${openValue}` : ''}${closeValue !== '' ? ` c: ${closeValue}` : ''} l: ${lowValue}`,
      highValueText: highValue,
      openValueText: openValue,
      closeValueText: closeValue,
      lowValueText: lowValue,
    });
  },

  getMaxValue(this: ChartPoint): ThemeValue {
    return this.highValue;
  },

  getMinValue(this: ChartPoint): ThemeValue {
    return this.lowValue;
  },
});
