/* eslint-disable @typescript-eslint/naming-convention */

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
    const center = this.series.getValueAxis().getCenter();
    const coord = this._getCoords(this.argument, this.value);
    const translator = this._getValTranslator();
    const maxRadius = translator.isInverted()
      ? translator.translate(CANVAS_POSITION_START)
      : translator.translate(CANVAS_POSITION_END);
    const normalizedRadius = isDefined(coord.radius) && coord.radius >= 0 ? coord.radius : null;

    this.vx = normalizeAngle(coord.angle);
    this.vy = normalizedRadius;
    this.radiusOuter = normalizedRadius;
    this.radiusLabels = Number(normalizedRadius) + RADIAL_LABEL_INDENT;

    this.radius = normalizedRadius;
    this.middleAngle = -coord.angle;
    this.angle = -coord.angle;

    this.x = coord.x;
    this.y = coord.y;
    this.centerX = center.x;
    this.defaultX = this.centerX;
    this.centerY = center.y;
    this.defaultY = this.centerY;

    this._translateErrorBars();

    this.inVisibleArea = this._checkRadiusForVisibleArea(normalizedRadius, maxRadius);
  },

  _checkRadiusForVisibleArea(radius: number | null, maxRadius: number): boolean {
    return isDefined(radius) && radius <= maxRadius;
  },

  _translateErrorBars(this: PolarPoint): void {
    const { errorBars } = this._options;
    const translator = this._getValTranslator();

    if (!errorBars) {
      return;
    }

    if (isDefined(this.lowError)) {
      this._lowErrorCoord = this.centerY - translator.translate(this.lowError);
    }
    if (isDefined(this.highError)) {
      this._highErrorCoord = this.centerY - translator.translate(this.highError);
    }
    this._errorBarPos = this.centerX;

    this._baseErrorBarPos = errorBars.type === 'stdDeviation' ? this._lowErrorCoord + (this._highErrorCoord - this._lowErrorCoord) / 2 : this.centerY - Number(this.radius);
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
    const visibleArea = this._getVisibleArea();
    const graphicBBox = this._getGraphicBBox();

    if (this._isPointInVisibleArea(visibleArea, graphicBBox)) {
      labelCoord = this._moveLabelOnCanvas(labelCoord, visibleArea, label.getBoundingRect());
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
    const translator = this._getValTranslator();
    const businessRange = translator.getBusinessRange();
    const maxRadius: number = translator.isInverted()
      ? translator.translate(CANVAS_POSITION_START)
      : translator.translate(CANVAS_POSITION_END);

    this.radiusInner = translator.translate(this.minValue);

    polarSymbolPoint._translate.call(this);

    if (this.radiusInner === null) {
      this.radiusInner = maxRadius;
      this.radius = maxRadius;
    } else if (this.radius === null) {
      this.radius = this.value >= businessRange.minVisible ? maxRadius : 0;
    } else if (this.radius > maxRadius) {
      this.radius = maxRadius;
    }

    this.radiusLabels = _max(this.radiusInner, this.radius);
    this.radiusOuter = this.radiusLabels;
    this.radiusLabels += RADIAL_LABEL_INDENT;
    this.defaultRadius = _math.min(this.radiusInner, this.radius);
    this.radiusInner = this.defaultRadius;

    this.angle = -normalizeAngle(this.middleAngleCorrection - this.angle);
    this.middleAngle = this.angle;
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
    const styles = this._getStyle();
    const coords = this.getMarkerCoords();
    let { innerRadius, outerRadius } = coords;

    const start = this._getCoords(this.argument, CANVAS_POSITION_DEFAULT);
    let { x, y } = coords;

    if (animationEnabled) {
      innerRadius = 0;
      outerRadius = 0;
      x = start.x;
      y = start.y;
    }

    this.graphic = renderer.arc(x, y, innerRadius, outerRadius, coords.startAngle, coords.endAngle).attr(styles).data({ 'chart-data-point': this }).append(group);
  },

  _checkLabelPosition(this: PolarPoint, label: PointLabel, coord: Coords): Coords {
    let labelCoord = coord;
    const visibleArea = this._getVisibleArea();
    const angleFunctions = getCosAndSin(this.middleAngle);
    const x = this.centerX + this.defaultRadius * angleFunctions.cos;
    const y = this.centerY - this.defaultRadius * angleFunctions.sin;

    if (
      x > visibleArea.minX
      && x < visibleArea.maxX
      && y > visibleArea.minY
      && y < visibleArea.maxY
    ) {
      labelCoord = this._moveLabelOnCanvas(labelCoord, visibleArea, label.getBoundingRect());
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
