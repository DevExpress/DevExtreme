/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { extend } from '@ts/core/utils/extend';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import consts from '@ts/viz/components/consts';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { Coords } from '@ts/viz/core/types';
import { getCosAndSin as _getCosAndSin, getVerticallyShiftedAngularCoords, normalizeAngle as _normalizeAngle } from '@ts/viz/core/utils';
import type { VisibleArea } from '@ts/viz/series/base_series';
import type {
  DrawnPoint,
  LabelConnector,
  MarkersGroup,
  PieCorrection,
  PiePoint,
  PieRadii,
  PointData,
  PointFormatObject,
  PointGraphic,
  PointInstance,
  PointLabel,
  PointStyles,
  TooltipParams,
} from '@ts/viz/series/points/base_point';
import type { LabelLayoutOptions, LabelRect } from '@ts/viz/series/points/label';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const _extend = extend;
const _round = Math.round;
const _sqrt = Math.sqrt;
const _acos = Math.acos;
const DEG = 180 / Math.PI;
const _abs = Math.abs;

const RADIAL_LABEL_INDENT = consts.radialLabelIndent;

export default _extend({}, symbolPoint, {
  _updateData(this: PiePoint, data: PointData, argumentChanged?: boolean): void {
    const that = this;
    symbolPoint._updateData.call(this, data);
    if (argumentChanged || !_isDefined(that._visible)) {
      that._visible = true;
    }

    that.originalMinValue = _isDefined(data.minValue)
      ? data.minValue
      : 0;
    that.minValue = that.originalMinValue;
    that.initialMinValue = that.originalMinValue;
  },

  animate(
    this: PiePoint & { graphic: PointGraphic },
    complete: (() => void) | undefined,
    duration?: number,
    delay?: number,
  ): void {
    const that = this;
    that.graphic.animate({
      x: that.centerX,
      y: that.centerY,
      outerRadius: that.radiusOuter,
      innerRadius: that.radiusInner,
      startAngle: that.toAngle,
      endAngle: that.fromAngle,
    }, {
      delay,
      partitionDuration: duration,
    }, complete);
  },

  correctPosition(this: PiePoint, correction: PieCorrection): void {
    const that = this;
    that.correctRadius(correction);
    that.correctLabelRadius(correction.radiusOuter + RADIAL_LABEL_INDENT);
    that.centerX = correction.centerX;
    that.centerY = correction.centerY;
  },

  correctRadius(this: PiePoint, correction: PieRadii): void {
    this.radiusInner = correction.radiusInner;
    this.radiusOuter = correction.radiusOuter;
  },

  correctLabelRadius(this: PiePoint, radiusLabels: number): void {
    this.radiusLabels = radiusLabels;
  },

  correctValue(this: PiePoint, correction: number, percent?: number, base?: number): void {
    const that = this;
    that.value = (base || that.normalInitialValue) + correction;
    that.minValue = correction;
    that.percent = percent;
    that._label.setDataField('percent', percent);
  },

  _updateLabelData(this: PiePoint): void {
    this._label.setData(this._getLabelFormatObject());
  },

  _getShiftLabelCoords(this: PiePoint): Coords {
    const that = this;
    const bBox = that._label.getBoundingRect();
    const coord = that._getLabelCoords(that._label);
    const visibleArea = that._getVisibleArea();

    if (that._isLabelDrawingWithoutPoints) {
      return that._checkLabelPosition(coord, bBox, visibleArea);
    }
    return that._getLabelExtraCoord(
      coord,
      that._checkVerticalLabelPosition(coord, bBox, visibleArea),
      bBox,
    );
  },

  _getLabelPosition(options: LabelLayoutOptions): string {
    return options.position;
  },

  getAnnotationCoords(this: PiePoint, location?: string): Coords {
    return this._getElementCoords(location !== 'edge' ? 'inside' : 'outside', this.radiusOuter, 0);
  },

  _getElementCoords(
    this: PointInstance,
    position: string,
    elementRadius: number,
    radialOffset: number,
    bBox: LabelRect = {
      x: 0, y: 0, width: 0, height: 0,
    },
  ): Coords {
    const that = this;
    const angleFunctions = _getCosAndSin(that.middleAngle);
    const { radiusInner, radiusOuter } = that;
    const columnsPosition = position === 'columns';
    let rad;
    let x;
    if (position === 'inside') {
      rad = radiusInner + (radiusOuter - radiusInner) / 2 + radialOffset;
      x = that.centerX + rad * angleFunctions.cos - bBox.width / 2;
    } else {
      rad = elementRadius + radialOffset;
      if (angleFunctions.cos > 0.1 || (columnsPosition && angleFunctions.cos >= 0)) {
        x = that.centerX + rad * angleFunctions.cos;
      } else if (angleFunctions.cos < -0.1 || (columnsPosition && angleFunctions.cos < 0)) {
        x = that.centerX + rad * angleFunctions.cos - bBox.width;
      } else {
        x = that.centerX + rad * angleFunctions.cos - bBox.width / 2;
      }
    }

    return {
      x,
      y: _round(that.centerY - rad * angleFunctions.sin - bBox.height / 2),
    };
  },

  _getLabelCoords(this: PointInstance, label: PointLabel): Coords {
    const that = this;
    const bBox = label.getBoundingRect();
    const options = label.getLayoutOptions();
    const position = that._getLabelPosition(options);

    return that._getElementCoords(position, that.radiusLabels, options.radialOffset, bBox);
  },

  _correctLabelCoord(
    this: PiePoint,
    coord: LabelRect,
    moveLabelsFromCenter?: boolean,
  ): LabelRect {
    const that = this;
    const label = that._label;
    const bBox = label.getBoundingRect();
    const labelWidth = bBox.width;
    const options = label.getLayoutOptions();
    const visibleArea = that._getVisibleArea();
    const rightBorderX = visibleArea.maxX - labelWidth;
    const leftBorderX = visibleArea.minX;
    const angleOfPoint = _normalizeAngle(that.middleAngle);
    const { centerX } = that;
    const { connectorOffset } = options;
    let { x } = coord;

    if (options.position === 'columns') {
      if (angleOfPoint <= 90 || angleOfPoint >= 270) {
        x = rightBorderX;
      } else {
        x = leftBorderX;
      }
      coord.x = x;
    } else if (options.position !== 'inside' && moveLabelsFromCenter) {
      if (angleOfPoint <= 90 || angleOfPoint >= 270) {
        if ((x - connectorOffset) < centerX) {
          x = centerX + connectorOffset;
        }
      } else if (x + labelWidth + connectorOffset > centerX) {
        x = centerX - labelWidth - connectorOffset;
      }
      coord.x = x;
    }
    return coord;
  },

  drawLabel(this: PiePoint): void {
    this.translate();

    // this function is called for drawing labels without points for checking size of labels
    this._isLabelDrawingWithoutPoints = true;
    this._drawLabel();
    this._isLabelDrawingWithoutPoints = false;
  },

  updateLabelCoord(this: PiePoint, moveLabelsFromCenter?: boolean): void {
    const that = this;
    const bBox = that._label.getBoundingRect();
    let coord: Coords | LabelRect = that._correctLabelCoord(bBox, moveLabelsFromCenter);

    coord = that._checkHorizontalLabelPosition(coord, bBox, that._getVisibleArea());
    that._label.shift(_round(coord.x), _round(bBox.y));
  },

  _checkVerticalLabelPosition(
    coord: Coords,
    box: LabelRect,
    visibleArea: VisibleArea,
  ): Coords {
    const { x } = coord;
    let { y } = coord;

    if (coord.y + box.height > visibleArea.maxY) {
      y = visibleArea.maxY - box.height;
    } else if (coord.y < visibleArea.minY) {
      y = visibleArea.minY;
    }
    return { x, y };
  },

  _getLabelExtraCoord(
    this: PiePoint,
    coord: Coords,
    shiftCoord: Coords,
    box: LabelRect,
  ): Coords {
    return coord.y !== shiftCoord.y ? getVerticallyShiftedAngularCoords({
      x: coord.x, y: coord.y, width: box.width, height: box.height,
    }, shiftCoord.y - coord.y, { x: this.centerX, y: this.centerY }) : coord;
  },

  _checkHorizontalLabelPosition(
    coord: Coords | LabelRect,
    box: LabelRect,
    visibleArea: VisibleArea,
  ): Coords {
    let { x } = coord;
    const { y } = coord;
    if (coord.x + box.width > visibleArea.maxX) {
      x = visibleArea.maxX - box.width;
    } else if (coord.x < visibleArea.minX) {
      x = visibleArea.minX;
    }
    return { x, y };
  },

  applyWordWrap(this: PiePoint, moveLabelsFromCenter?: boolean): boolean {
    const that = this;
    const label = that._label;
    const box = label.getBoundingRect();
    const visibleArea = that._getVisibleArea();
    const { position } = label.getLayoutOptions();
    let { width } = box;
    let rowCountChanged = false;

    if (position === 'columns' && that.series.index > 0) {
      width = visibleArea.maxX - that.centerX - that.radiusLabels;
    } else if (position === 'inside') {
      if (width > (visibleArea.maxX - visibleArea.minX)) {
        width = visibleArea.maxX - visibleArea.minX;
      }
    } else if (moveLabelsFromCenter && box.x < that.centerX && box.width + box.x > that.centerX) {
      width = Math.floor((visibleArea.maxX - visibleArea.minX) / 2);
    } else if (box.x + width > visibleArea.maxX) {
      width = visibleArea.maxX - box.x;
    } else if (box.x < visibleArea.minX) {
      width = box.x + width - visibleArea.minX;
    }
    if (width < box.width) {
      rowCountChanged = label.fit(width);
    }
    return rowCountChanged;
  },

  setLabelTrackerData(this: PiePoint): void {
    this._label.setTrackerData(this);
  },

  _checkLabelPosition(
    this: PiePoint,
    coord: Coords,
    bBox: LabelRect,
    visibleArea: VisibleArea,
  ): Coords {
    const labelCoord = this._checkHorizontalLabelPosition(coord, bBox, visibleArea);
    return this._checkVerticalLabelPosition(labelCoord, bBox, visibleArea);
  },

  _getLabelConnector(this: PointInstance): LabelConnector {
    const that = this;
    const rad = that.radiusOuter;
    const seriesStyle = that._options.styles.normal;
    const strokeWidthBy2 = seriesStyle['stroke-width'] / 2;
    const borderWidth = that.series.getOptions().containerBackgroundColor === seriesStyle.stroke
      ? _round(strokeWidthBy2)
      : _round(-strokeWidthBy2);
    const angleFunctions = _getCosAndSin(_round(that.middleAngle));

    return {
      x: _round(that.centerX + (rad - borderWidth) * angleFunctions.cos),
      y: _round(that.centerY - (rad - borderWidth) * angleFunctions.sin),
      angle: that.middleAngle,
    };
  },

  _drawMarker(
    this: PiePoint,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
    firstDrawing?: boolean,
  ): void {
    const that = this;
    let {
      radiusOuter, radiusInner, fromAngle, toAngle,
    } = that;

    if (animationEnabled) {
      radiusInner = 0;
      radiusOuter = 0;
      if (!firstDrawing) {
        fromAngle = that.shiftedAngle;
        toAngle = fromAngle;
      }
    }
    that.graphic = renderer
      .arc(that.centerX, that.centerY, radiusInner, radiusOuter, toAngle, fromAngle)
      .attr({ 'stroke-linejoin': 'round' })
      .smartAttr(that._getStyle())
      .data({ 'chart-data-point': that })
      .sharp()
      .append(group);
  },

  getTooltipParams(this: PointInstance): TooltipParams {
    const that = this;
    const angleFunctions = _getCosAndSin(that.middleAngle);
    const { radiusInner, radiusOuter } = that;
    return {
      x: that.centerX + (radiusInner + (radiusOuter - radiusInner) / 2) * angleFunctions.cos,
      y: that.centerY - (radiusInner + (radiusOuter - radiusInner) / 2) * angleFunctions.sin,
      offset: 0,
    };
  },

  _translate(this: PiePoint): void {
    const that = this;
    const angle = that.shiftedAngle || 0;
    const { value, minValue } = that;
    const translator = that._getValTranslator();

    that.fromAngle = translator.translate(minValue) + angle;
    that.toAngle = translator.translate(value) + angle;
    that.middleAngle = translator.translate((value - minValue) / 2 + minValue) + angle;
    if (!that.isVisible()) {
      that.fromAngle = that.fromAngle || angle;
      that.middleAngle = that.fromAngle;
      that.toAngle = that.fromAngle;
    }
  },

  getMarkerVisibility(): boolean {
    return true;
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
    _: MarkersGroup | undefined,
    callback?: () => void,
  ): void {
    let markerStyle = style;
    const that = this;

    if (!animationEnabled) {
      markerStyle = _extend({
        x: that.centerX,
        y: that.centerY,
        outerRadius: that.radiusOuter,
        innerRadius: that.radiusInner,
        startAngle: that.toAngle,
        endAngle: that.fromAngle,
      }, markerStyle);
    }

    that.graphic.smartAttr(markerStyle).sharp();
    callback && callback();
  },

  getLegendStyles(this: PiePoint): PointStyles['legendStyles'] {
    return this._styles.legendStyles;
  },

  isInVisibleArea(): boolean {
    return true;
  },

  hide(this: PiePoint): void {
    const that = this;
    if (that._visible) {
      that._visible = false;
      that.hideTooltip();
      that._options.visibilityChanged();
    }
  },

  show(this: PiePoint): void {
    const that = this;
    if (!that._visible) {
      that._visible = true;
      that._options.visibilityChanged();
    }
  },

  setInvisibility(this: PiePoint): void {
    this._label.draw(false);
  },

  isVisible(this: PiePoint): boolean {
    return this._visible;
  },

  _getFormatObject(this: PiePoint, tooltip: TooltipInstance): PointFormatObject {
    const formatObject = symbolPoint._getFormatObject.call(this, tooltip);
    const { percent } = this;

    formatObject.percent = percent;
    formatObject.percentText = tooltip.formatValue(percent, 'percent');

    return formatObject;
  },

  getColor(this: PiePoint): string {
    /* eslint-disable-next-line @typescript-eslint/no-unsafe-return --
    the style fill is an untyped option value, and 26_1 has no paintedColor() */
    return this._styles.normal.fill;
  },

  coordsIn(this: PiePoint, x: number, y: number): boolean {
    const that = this;
    const lx = x - that.centerX;
    const ly = y - that.centerY;
    const r = _sqrt(lx * lx + ly * ly);
    const fromAngle = that.fromAngle % 360;
    const toAngle = that.toAngle % 360;
    let angle;

    if (r < that.radiusInner || r > that.radiusOuter || r === 0) {
      return false;
    }

    angle = _acos(lx / r) * DEG * (ly > 0 ? -1 : 1);

    if (angle < 0) {
      angle += 360;
    }

    if (fromAngle === toAngle && _abs(that.toAngle - that.fromAngle) > 1E-4) {
      return true;
    }
    return fromAngle >= toAngle
      ? angle <= fromAngle && angle >= toAngle
      : !(angle >= fromAngle && angle <= toAngle);
  },
});
