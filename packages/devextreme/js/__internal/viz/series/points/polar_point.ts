/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-unused-expressions */

import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import consts from '@ts/viz/components/consts';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { RendererInstance, SvgAttributes, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { Coords } from '@ts/viz/core/types';
import {
  convertPolarToXY,
  convertXYToPolar,
  getCosAndSin,
  normalizeAngle,
} from '@ts/viz/core/utils';
import type { VisibleArea } from '@ts/viz/series/base_series';
import barPoint from '@ts/viz/series/points/bar_point';
import type {
  ArcCoords,
  CorrectOptions,
  PointLabel,
  PolarBarPoint,
  PolarCoords,
  PolarPoint,
} from '@ts/viz/series/points/base_point';
import type { LabelRect } from '@ts/viz/series/points/label';
import piePoint from '@ts/viz/series/points/pie_point';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const _extend = extend;

const _math = Math;
const _max = _math.max;

const RADIAL_LABEL_INDENT = consts.radialLabelIndent;

const ERROR_BARS_ANGLE_OFFSET = 90;
const CANVAS_POSITION_START = 'canvas_position_start';
const CANVAS_POSITION_END = 'canvas_position_end';
const CANVAS_POSITION_DEFAULT = 'canvas_position_default';

export const polarSymbolPoint = _extend({}, symbolPoint, {

  _getLabelCoords: piePoint._getLabelCoords,
  _getElementCoords: piePoint._getElementCoords,

  _moveLabelOnCanvas(coord: Coords, visibleArea: VisibleArea, labelBBox: LabelRect): Coords {
    let { x, y } = coord;
    if (visibleArea.minX > x) {
      x = visibleArea.minX;
    }
    if (visibleArea.maxX < (x + labelBBox.width)) {
      x = visibleArea.maxX - labelBBox.width;
    }
    if (visibleArea.minY > y) {
      y = visibleArea.minY;
    }
    if (visibleArea.maxY < (y + labelBBox.height)) {
      y = visibleArea.maxY - labelBBox.height;
    }

    return { x, y };
  },

  _getLabelPosition(): string {
    return 'outside';
  },

  _getCoords(this: PolarPoint, argument: ThemeValue, value: ThemeValue): PolarCoords {
    const axis = this.series.getValueAxis();
    const startAngle = axis.getAngles()[0];
    const angle = this._getArgTranslator().translate(argument);
    const radius = this._getValTranslator().translate(value);
    const coords = convertPolarToXY(axis.getCenter(), axis.getAngles()[0], angle, radius);

    return Object.assign(coords, { angle: angle + startAngle - 90, radius });
  },

  _translate(this: PolarPoint): void {
    const that = this;
    const center = that.series.getValueAxis().getCenter();
    const coord = that._getCoords(that.argument, that.value);
    const translator = that._getValTranslator();
    const maxRadius = translator.isInverted()
      ? translator.translate(CANVAS_POSITION_START)
      : translator.translate(CANVAS_POSITION_END);
    const normalizedRadius = isDefined(coord.radius) && coord.radius >= 0 ? coord.radius : null;

    that.vx = normalizeAngle(coord.angle);
    that.vy = normalizedRadius;
    that.radiusOuter = normalizedRadius;
    that.radiusLabels = Number(normalizedRadius) + RADIAL_LABEL_INDENT;

    that.radius = normalizedRadius;
    that.middleAngle = -coord.angle;
    that.angle = -coord.angle;

    that.x = coord.x;
    that.y = coord.y;
    that.centerX = center.x;
    that.defaultX = that.centerX;
    that.centerY = center.y;
    that.defaultY = that.centerY;

    that._translateErrorBars();

    that.inVisibleArea = that._checkRadiusForVisibleArea(normalizedRadius, maxRadius);
  },

  _checkRadiusForVisibleArea(radius: number | null, maxRadius: number): boolean {
    return isDefined(radius) && radius <= maxRadius;
  },

  _translateErrorBars(this: PolarPoint): void {
    const that = this;
    const { errorBars } = that._options;
    const translator = that._getValTranslator();

    if (!errorBars) {
      return;
    }

    isDefined(that.lowError)
      && (that._lowErrorCoord = that.centerY - translator.translate(that.lowError));
    isDefined(that.highError)
      && (that._highErrorCoord = that.centerY - translator.translate(that.highError));
    that._errorBarPos = that.centerX;

    that._baseErrorBarPos = errorBars.type === 'stdDeviation' ? that._lowErrorCoord + (that._highErrorCoord - that._lowErrorCoord) / 2 : that.centerY - Number(that.radius);
  },

  _getTranslates(this: PolarPoint, animationEnabled?: boolean): Coords {
    return animationEnabled ? this.getDefaultCoords() : { x: this.x, y: this.y };
  },

  getDefaultCoords(this: PolarPoint): Coords {
    const cosSin = getCosAndSin(-this.angle);
    const radius = this._getValTranslator().translate(CANVAS_POSITION_DEFAULT);
    const x = this.defaultX + radius * cosSin.cos;
    const y = this.defaultY + radius * cosSin.sin;

    return { x, y };
  },

  _addLabelAlignmentAndOffset(label: PointLabel, coord: Coords): Coords {
    return coord;
  },

  _checkLabelPosition(this: PolarPoint, label: PointLabel, coord: Coords): Coords {
    let labelCoord = coord;
    const that = this;
    const visibleArea = that._getVisibleArea();
    const graphicBBox = that._getGraphicBBox();

    if (that._isPointInVisibleArea(visibleArea, graphicBBox)) {
      labelCoord = that._moveLabelOnCanvas(labelCoord, visibleArea, label.getBoundingRect());
    }

    return labelCoord;
  },

  _getErrorBarSettings(this: PolarPoint): SvgAttributes {
    const settings = symbolPoint._getErrorBarSettings.call(this);
    settings.rotate = ERROR_BARS_ANGLE_OFFSET - this.angle;
    settings.rotateX = this.centerX;
    settings.rotateY = this.centerY;

    return settings;
  },

  getCoords(this: PolarPoint, min?: boolean): Coords {
    return min ? this.getDefaultCoords() : { x: this.x, y: this.y };
  },
});

export const polarBarPoint = _extend({}, barPoint, {

  _translateErrorBars: polarSymbolPoint._translateErrorBars,

  _getErrorBarSettings: polarSymbolPoint._getErrorBarSettings,

  _moveLabelOnCanvas: polarSymbolPoint._moveLabelOnCanvas,

  _getLabelCoords: piePoint._getLabelCoords,
  _getElementCoords: piePoint._getElementCoords,

  _getLabelConnector: piePoint._getLabelConnector,

  getTooltipParams: piePoint.getTooltipParams,

  _getLabelPosition: piePoint._getLabelPosition,

  _getCoords: polarSymbolPoint._getCoords,

  _translate(this: PolarPoint): void {
    const that = this;
    const translator = that._getValTranslator();
    const businessRange = translator.getBusinessRange();
    const maxRadius: number = translator.isInverted()
      ? translator.translate(CANVAS_POSITION_START)
      : translator.translate(CANVAS_POSITION_END);

    that.radiusInner = translator.translate(that.minValue);

    polarSymbolPoint._translate.call(that);

    if (that.radiusInner === null) {
      that.radiusInner = maxRadius;
      that.radius = maxRadius;
    } else if (that.radius === null) {
      that.radius = that.value >= businessRange.minVisible ? maxRadius : 0;
    } else if (that.radius > maxRadius) {
      that.radius = maxRadius;
    }

    that.radiusLabels = _max(that.radiusInner, that.radius);
    that.radiusOuter = that.radiusLabels;
    that.radiusLabels += RADIAL_LABEL_INDENT;
    that.defaultRadius = _math.min(that.radiusInner, that.radius);
    that.radiusInner = that.defaultRadius;

    that.angle = -normalizeAngle(that.middleAngleCorrection - that.angle);
    that.middleAngle = that.angle;
  },

  _checkRadiusForVisibleArea(this: PolarPoint, radius: number | null): boolean {
    return isDefined(radius) || this._getValTranslator().translate(this.minValue) > 0;
  },

  _getErrorBarBaseEdgeLength(this: PolarBarPoint): number {
    const coord = this.getMarkerCoords();
    return (_math.PI * coord.outerRadius * _math.abs(coord.startAngle - coord.endAngle)) / 180;
  },

  getMarkerCoords(this: PolarBarPoint): ArcCoords {
    return {
      x: this.centerX,
      y: this.centerY,
      outerRadius: this.radiusOuter,
      innerRadius: this.defaultRadius,
      startAngle: this.middleAngle - this.interval / 2,
      endAngle: this.middleAngle + this.interval / 2,
    };
  },

  _drawMarker(
    this: PolarBarPoint,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
  ): void {
    const that = this;
    const styles = that._getStyle();
    const coords = that.getMarkerCoords();
    let { innerRadius, outerRadius } = coords;

    const start = that._getCoords(that.argument, CANVAS_POSITION_DEFAULT);
    let { x, y } = coords;

    if (animationEnabled) {
      innerRadius = 0;
      outerRadius = 0;
      x = start.x;
      y = start.y;
    }

    that.graphic = renderer.arc(x, y, innerRadius, outerRadius, coords.startAngle, coords.endAngle).attr(styles).data({ 'chart-data-point': that }).append(group);
  },

  _checkLabelPosition(this: PolarPoint, label: PointLabel, coord: Coords): Coords {
    let labelCoord = coord;
    const that = this;
    const visibleArea = that._getVisibleArea();
    const angleFunctions = getCosAndSin(that.middleAngle);
    const x = that.centerX + that.defaultRadius * angleFunctions.cos;
    const y = that.centerY - that.defaultRadius * angleFunctions.sin;

    if (
      x > visibleArea.minX
      && x < visibleArea.maxX
      && y > visibleArea.minY
      && y < visibleArea.maxY
    ) {
      labelCoord = that._moveLabelOnCanvas(labelCoord, visibleArea, label.getBoundingRect());
    }
    return labelCoord;
  },

  _addLabelAlignmentAndOffset(label: PointLabel, coord: Coords): Coords {
    return coord;
  },

  correctCoordinates(this: PolarPoint, correctOptions: CorrectOptions): void {
    this.middleAngleCorrection = correctOptions.offset;
    this.interval = correctOptions.width;
  },

  coordsIn(this: PolarBarPoint, x: number, y: number): boolean {
    const val = convertXYToPolar(this.series.getValueAxis().getCenter(), x, y);
    const coords = this.getMarkerCoords();
    const isBetweenAngles = coords.startAngle < coords.endAngle
      ? -val.phi >= coords.startAngle && -val.phi <= coords.endAngle
      : -val.phi <= coords.startAngle && -val.phi >= coords.endAngle;

    return val.r >= coords.innerRadius && val.r <= coords.outerRadius && isBetweenAngles;
  },
});
