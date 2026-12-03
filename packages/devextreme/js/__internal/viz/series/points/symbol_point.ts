/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import { getWindow, hasProperty } from '@ts/core/utils/window';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { BBox, Coords } from '@ts/viz/core/types';
import { normalizeEnum as _normalizeEnum } from '@ts/viz/core/utils';
import type { VisibleArea } from '@ts/viz/series/base_series';
import type {
  ChartPoint,
  CrosshairData,
  DrawnPoint,
  LabelConnector,
  PiePoint,
  PointData,
  PointFormatObject,
  PointGraphic,
  PointImage,
  PointInstance,
  PointLabel,
  PointOptions,
  SymbolPoint,
  TooltipParams,
} from '@ts/viz/series/points/base_point';
import type { LabelPointPosition } from '@ts/viz/series/points/label';
import { Label } from '@ts/viz/series/points/label';

interface LegacyPointerNavigator {
  msPointerEnabled?: boolean;
  msMaxTouchPoints?: number;
  pointerEnabled?: boolean;
  maxTouchPoints?: number;
}

type TrackerRadiusPoint = SymbolPoint & {
  __debug_navigator?: LegacyPointerNavigator;
  __debug_browserNavigator?: LegacyPointerNavigator;
};

const window = getWindow();
const DEFAULT_IMAGE_WIDTH = 20;
const DEFAULT_IMAGE_HEIGHT = 20;
const LABEL_OFFSET = 10;
const CANVAS_POSITION_DEFAULT = 'canvas_position_default';

function getSquareMarkerCoords(radius: number): number[] {
  return [
    -radius, -radius,
    radius, -radius,
    radius, radius,
    -radius, radius,
    -radius, -radius,
  ];
}

function getPolygonMarkerCoords(radius: number): number[] {
  const r = Math.ceil(radius); // T100386
  return [
    -r, 0,
    0, -r,
    r, 0,
    0, r,
    -r, 0,
  ];
}

function getCrossMarkerCoords(radius: number): number[] {
  const r = Math.ceil(radius); // T100386
  const floorHalfRadius = Math.floor(r / 2);
  const ceilHalfRadius = Math.ceil(r / 2);

  return [
    -r, -floorHalfRadius,
    -floorHalfRadius, -r,
    0, -ceilHalfRadius,
    floorHalfRadius, -r,
    r, -floorHalfRadius,
    ceilHalfRadius, 0,
    r, floorHalfRadius,
    floorHalfRadius, r,
    0, ceilHalfRadius,
    -floorHalfRadius, r,
    -r, floorHalfRadius,
    -ceilHalfRadius, 0,
  ];
}

function getTriangleDownMarkerCoords(radius: number): number[] {
  return [
    -radius, -radius,
    radius, -radius,
    0, radius,
    -radius, -radius,
  ];
}

function getTriangleUpMarkerCoords(radius: number): number[] {
  return [
    -radius, radius,
    radius, radius,
    0, -radius,
    -radius, radius,
  ];
}

export default {
  deleteLabel(this: PointInstance): void {
    this._label.dispose();
    // @ts-expect-error deleteLabel() drops the label until _updateLabelOptions() creates a new one
    this._label = null;
  },

  _hasGraphic(this: PointInstance): PointGraphic | null | undefined {
    return this.graphic;
  },

  clearVisibility(this: PointInstance): void {
    const { graphic } = this;
    if (graphic && graphic.attr('visibility')) {
      graphic.attr({ visibility: null });
    }
  },

  isVisible(this: PointInstance): boolean {
    return this.inVisibleArea && this.series.isVisible();
  },

  setInvisibility(this: PointInstance): void {
    const { graphic } = this;
    if (graphic && graphic.attr('visibility') !== 'hidden') {
      graphic.attr({ visibility: 'hidden' });
    }
    if (this._errorBar) {
      this._errorBar.attr({ visibility: 'hidden' });
    }
    this._label.draw(false);
  },

  clearMarker(this: PointInstance): void {
    const { graphic } = this;
    if (graphic) {
      graphic.attr(this._emptySettings);
    }
  },

  _createLabel(this: PointInstance): void {
    this._label = new Label({
      renderer: this.series._renderer,
      labelsGroup: this.series._labelsGroup,
      point: this,
    });
  },

  _calculateVisibility(this: PointInstance, x: number, y: number): void {
    const {
      minX, maxX, minY, maxY,
    } = this._getVisibleArea();

    this.inVisibleArea = minX <= x && maxX >= x && minY <= y && maxY >= y;
  },

  _updateLabelData(this: PointInstance): void {
    this._label.setData(this._getLabelFormatObject());
  },

  _updateLabelOptions(this: PointInstance): void {
    if (!this._label) {
      this._createLabel();
    }
    this._label.setOptions(this._options.label);
  },

  _checkImage(image: PointImage | undefined): image is PointImage {
    return _isDefined(image) && (typeof image === 'string' || _isDefined(image.url));
  },

  _fillStyle(this: PointInstance): void {
    this._styles = this._options.styles;
  },

  _checkSymbol(this: PointInstance, oldOptions: PointOptions, newOptions: PointOptions): boolean {
    const oldSymbol = oldOptions.symbol;
    const newSymbol = newOptions.symbol;
    const symbolChanged = (oldSymbol === 'circle' && newSymbol !== 'circle') || (oldSymbol !== 'circle' && newSymbol === 'circle');
    const imageChanged = this._checkImage(oldOptions.image) !== this._checkImage(newOptions.image);

    return !!(symbolChanged || imageChanged);
  },
  _populatePointShape(symbol: string, radius: number): number[] | undefined {
    switch (symbol) {
      case 'square':
        return getSquareMarkerCoords(radius);
      case 'polygon':
        return getPolygonMarkerCoords(radius);
      case 'triangle':
      case 'triangleDown':
        return getTriangleDownMarkerCoords(radius);
      case 'triangleUp':
        return getTriangleUpMarkerCoords(radius);
      case 'cross':
        return getCrossMarkerCoords(radius);
      default:
        break;
    }

    return undefined;
  },

  hasCoords(this: PointInstance): boolean {
    return this.x !== null && this.y !== null;
  },

  correctValue(this: ChartPoint, correction: number): void {
    const axis = this.series.getValueAxis();
    if (this.hasValue()) {
      this.properValue = axis.validateUnit(
        this.initialValue.valueOf() + correction.valueOf(),
      );
      this.value = this.properValue;
      this.minValue = axis.validateUnit(correction);
    }
  },

  resetCorrection(this: PointInstance): void {
    this.properValue = this.initialValue;
    this.value = this.properValue;
    this.minValue = CANVAS_POSITION_DEFAULT;
  },

  resetValue(this: PointInstance): void {
    if (this.hasValue()) {
      this.value = 0;
      this.properValue = 0;
      this.initialValue = 0;
      this.minValue = 0;

      this._label.setDataField('value', this.value);
    }
  },

  _getTranslates(this: PointInstance, animationEnabled?: boolean): Coords {
    let translateX = this.x;
    let translateY = this.y;

    if (animationEnabled) {
      if (this._options.rotated) {
        translateX = this.defaultX;
      } else {
        translateY = this.defaultY;
      }
    }
    return { x: translateX, y: translateY };
  },

  _createImageMarker(
    renderer: RendererInstance,
    settings: SvgAttributes,
    options: PointImage,
  ): SvgElementInstance {
    const width = options.width || DEFAULT_IMAGE_WIDTH;
    const height = options.height || DEFAULT_IMAGE_HEIGHT;

    return renderer
      .image(
        -Math.round(width * 0.5),
        -Math.round(height * 0.5),
        width,
        height,
        options.url ? options.url.toString() : options.toString(),
        'center',
      )
      .attr({
        translateX: settings.translateX,
        translateY: settings.translateY,
        visibility: settings.visibility,
      });
  },

  _createSymbolMarker(
    this: PointInstance,
    renderer: RendererInstance,
    pointSettings: SvgAttributes,
  ): SvgElementInstance | undefined {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let marker: SvgElementInstance | undefined;
    const { symbol } = this._options;

    if (symbol === 'circle') {
      delete pointSettings.points;
      marker = renderer.circle().attr(pointSettings);
    } else if (symbol === 'square' || symbol === 'polygon' || symbol === 'triangle' || symbol === 'triangleDown' || symbol === 'triangleUp' || symbol === 'cross') {
      marker = renderer.path([], 'area').attr(pointSettings).sharp();
    }

    return marker;
  },

  _createMarker(
    this: PointInstance,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    image: PointImage | undefined,
    settings: SvgAttributes,
  ): SvgElementInstance | undefined {
    const marker = this._checkImage(image)
      ? this._createImageMarker(renderer, settings, image)
      : this._createSymbolMarker(renderer, settings);
    if (marker) {
      marker.data({ 'chart-data-point': this }).append(group);
    }
    return marker;
  },

  _getSymbolBBox(x: number, y: number, r: number): BBox {
    return {
      x: x - r,
      y: y - r,
      width: r * 2,
      height: r * 2,
    };
  },

  _getImageBBox(this: PointInstance, x: number, y: number): BBox {
    const { image } = this._options;
    const width = image.width || DEFAULT_IMAGE_WIDTH;
    const height = image.height || DEFAULT_IMAGE_HEIGHT;

    return {
      x: x - Math.round(width / 2),
      y: y - Math.round(height / 2),
      width,
      height,
    };
  },

  _getGraphicBBox(this: SymbolPoint): BBox {
    const options = this._options;
    const { x, y } = this;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let bBox: BBox;

    if (options.visible) {
      bBox = this._checkImage(options.image)
        ? this._getImageBBox(x, y)
        : this._getSymbolBBox(x, y, options.styles.normal.r);
    } else {
      bBox = {
        x, y, width: 0, height: 0,
      };
    }

    return bBox;
  },

  hideInsideLabel: noop,

  _getShiftLabelCoords(this: PointInstance, label: PointLabel): Coords {
    const coord = this._addLabelAlignmentAndOffset(label, this._getLabelCoords(label));

    return this._checkLabelPosition(label, coord);
  },

  _drawLabel(this: PointInstance): void {
    const customVisibility = this._getCustomLabelVisibility();
    const label = this._label;
    const isVisible = this._showForZeroValues()
      && this.hasValue()
      && customVisibility !== false
      && (this.series.getLabelVisibility() || customVisibility);

    label.draw(!!isVisible);
  },

  correctLabelPosition(this: PointInstance, label: PointLabel): void {
    const coord = this._getShiftLabelCoords(label);
    if (!this.hideInsideLabel(label, coord)) {
      label.setFigureToDrawConnector(this._getLabelConnector(label.pointPosition));
      label.shift(Math.round(coord.x), Math.round(coord.y));
    }
  },

  _showForZeroValues(): unknown {
    return true;
  },

  _getLabelConnector(
    this: PointInstance,
    pointPosition?: LabelPointPosition,
  ): LabelConnector {
    const bBox = this._getGraphicBBox(pointPosition);
    const w2 = bBox.width / 2;
    const h2 = bBox.height / 2;
    // This is to make label connector end at the center of point; "width" and "height" are required
    // by the path building algorithm
    // TODO: When path building algorithm is updated remove "width" and "height"
    return { x: bBox.x + w2, y: bBox.y + h2, r: this._options.visible ? Math.max(w2, h2) : 0 };
  },

  _getPositionFromLocation(this: PointInstance): Coords {
    return { x: this.x, y: this.y };
  },

  _isPointInVisibleArea(visibleArea: VisibleArea, graphicBBox: BBox): boolean {
    return (
      visibleArea.minX <= graphicBBox.x + graphicBBox.width
      && visibleArea.maxX >= graphicBBox.x
      && visibleArea.minY <= graphicBBox.y + graphicBBox.height
      && visibleArea.maxY >= graphicBBox.y
    );
  },

  _checkLabelPosition(this: PointInstance, label: PointLabel, coord: Coords): Coords {
    const visibleArea = this._getVisibleArea();
    const labelBBox = label.getBoundingRect();
    const graphicBBox = this._getGraphicBBox(label.pointPosition);
    const fullGraphicBBox = this._getGraphicBBox();
    const isInside = label.getLayoutOptions().position === 'inside';
    const offset = LABEL_OFFSET;

    if (this._isPointInVisibleArea(visibleArea, fullGraphicBBox)) {
      if (!this._options.rotated) {
        if (visibleArea.minX > coord.x) {
          coord.x = visibleArea.minX;
        }
        if (visibleArea.maxX < (coord.x + labelBBox.width)) {
          coord.x = visibleArea.maxX - labelBBox.width;
        }
        if (visibleArea.minY > coord.y) {
          coord.y = isInside
            ? visibleArea.minY
            : graphicBBox.y + graphicBBox.height + offset;
        }
        if (visibleArea.maxY < (coord.y + labelBBox.height)) {
          coord.y = isInside
            ? visibleArea.maxY - labelBBox.height
            : graphicBBox.y - labelBBox.height - offset;
        }
      } else {
        if (visibleArea.minX > coord.x) {
          coord.x = isInside
            ? visibleArea.minX
            : graphicBBox.x + graphicBBox.width + offset;
        }
        if (visibleArea.maxX < (coord.x + labelBBox.width)) {
          coord.x = isInside
            ? visibleArea.maxX - labelBBox.width
            : graphicBBox.x - offset - labelBBox.width;
        }
        if (visibleArea.minY > coord.y) {
          coord.y = visibleArea.minY;
        }
        if (visibleArea.maxY < (coord.y + labelBBox.height)) {
          coord.y = visibleArea.maxY - labelBBox.height;
        }
      }
    }

    return coord;
  },

  _addLabelAlignmentAndOffset(
    this: PointInstance,
    label: PointLabel,
    coord: Coords,
  ): Coords {
    const labelBBox = label.getBoundingRect();
    const labelOptions = label.getLayoutOptions();

    if (!this._options.rotated) {
      if (labelOptions.alignment === 'left') {
        coord.x += labelBBox.width / 2;
      } else if (labelOptions.alignment === 'right') {
        coord.x -= labelBBox.width / 2;
      }
    }

    coord.x += labelOptions.horizontalOffset;
    coord.y += labelOptions.verticalOffset;
    return coord;
  },

  _getLabelCoords(this: PointInstance, label: PointLabel): Coords {
    return this._getLabelCoordOfPosition(label, this._getLabelPosition(label.pointPosition));
  },

  _getLabelCoordOfPosition(
    this: PointInstance,
    label: PointLabel,
    position: string,
  ): Coords {
    const labelBBox = label.getBoundingRect();
    const graphicBBox = this._getGraphicBBox(label.pointPosition);
    const offset = LABEL_OFFSET;
    const centerY = graphicBBox.height / 2 - labelBBox.height / 2;
    const centerX = graphicBBox.width / 2 - labelBBox.width / 2;
    let { x, y } = graphicBBox;

    switch (position) {
      case 'left':
        x -= labelBBox.width + offset;
        y += centerY;
        break;
      case 'right':
        x += graphicBBox.width + offset;
        y += centerY;
        break;
      case 'top':
        x += centerX;
        y -= labelBBox.height + offset;
        break;
      case 'bottom':
        x += centerX;
        y += graphicBBox.height + offset;
        break;
      case 'inside':
        x += centerX;
        y += centerY;
        break;
      default:
        break;
    }

    return { x, y };
  },

  _drawMarker(
    this: SymbolPoint,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
  ): void {
    const options = this._options;
    const translates = this._getTranslates(animationEnabled);
    const style = this._getStyle();

    this.graphic = this._createMarker(
      renderer,
      group,
      options.image,
      extend(
        {
          translateX: translates.x,
          translateY: translates.y,
          points: this._populatePointShape(options.symbol, style.r),
        },
        style,
      ),
    );
  },

  _getErrorBarSettings(): SvgAttributes {
    return { visibility: 'visible' };
  },

  _getErrorBarBaseEdgeLength(this: PointInstance): number {
    return this.getPointRadius() * 2;
  },

  _drawErrorBar(
    this: PointInstance,
    renderer: RendererInstance,
    group?: SvgElementInstance,
  ): void {
    if (!this._options.errorBars) {
      return;
    }
    const options = this._options;
    const errorBarOptions = options.errorBars;
    const points: number[][] = [];
    const pos = this._errorBarPos;
    let high = this._highErrorCoord;
    let low = this._lowErrorCoord;
    const displayMode = _normalizeEnum(errorBarOptions.displayMode);
    const isHighDisplayMode = displayMode === 'high';
    const isLowDisplayMode = displayMode === 'low';
    const highErrorOnly = (isHighDisplayMode || !_isDefined(low))
      && _isDefined(high)
      && !isLowDisplayMode;
    const lowErrorOnly = (isLowDisplayMode || !_isDefined(high))
      && _isDefined(low)
      && !isHighDisplayMode;

    let { edgeLength } = errorBarOptions;

    if (edgeLength <= 1 && edgeLength > 0) {
      edgeLength = this._getErrorBarBaseEdgeLength() * errorBarOptions.edgeLength;
    }

    edgeLength = Math.floor(parseInt(edgeLength, 10) / 2);

    if (highErrorOnly) {
      low = this._baseErrorBarPos;
    }
    if (lowErrorOnly) {
      high = this._baseErrorBarPos;
    }

    if (displayMode !== 'none' && _isDefined(high) && _isDefined(low) && _isDefined(pos)) {
      if (!lowErrorOnly) {
        points.push([pos - edgeLength, high, pos + edgeLength, high]);
      }
      points.push([pos, high, pos, low]);
      if (!highErrorOnly) {
        points.push([pos + edgeLength, low, pos - edgeLength, low]);
      }

      if (options.rotated) {
        each(points, (_, p) => {
          p.reverse();
        });
      }

      const settings = this._getErrorBarSettings(errorBarOptions);
      if (!this._errorBar) {
        this._errorBar = renderer.path(points, 'line').attr(settings).append(group);
      } else {
        settings.points = points;
        this._errorBar.attr(settings);
      }
    } else if (this._errorBar) {
      this._errorBar.attr({ visibility: 'hidden' });
    }
  },

  getTooltipParams(this: PointInstance): TooltipParams {
    const { graphic } = this;
    return {
      x: this.x,
      y: this.y,
      offset: graphic ? graphic.getBBox().height / 2 : 0,
    };
  },

  setPercentValue(
    this: PointInstance,
    absTotal: number,
    total: number,
    leftHoleTotal: number,
    rightHoleTotal: number,
  ): void {
    const valuePercent = (this.value / absTotal) || 0;
    const minValuePercent = (this.minValue / absTotal) || 0;
    const percent = valuePercent - minValuePercent;

    this._label.setDataField('percent', percent);
    this._label.setDataField('total', total);

    if (this.series.isFullStackedSeries() && this.hasValue()) {
      if (this.leftHole) {
        this.leftHole /= absTotal - leftHoleTotal;
        this.minLeftHole = Number(this.minLeftHole) / (absTotal - leftHoleTotal);
      }
      if (this.rightHole) {
        this.rightHole /= absTotal - rightHoleTotal;
        this.minRightHole = Number(this.minRightHole) / (absTotal - rightHoleTotal);
      }
      this.value = valuePercent;
      this.properValue = valuePercent;
      this.minValue = !minValuePercent ? this.minValue : minValuePercent;
    }
  },

  _storeTrackerR(this: TrackerRadiusPoint): number {
    let { navigator } = window;
    const { r } = this._options.styles.normal;
    /// #DEBUG
    navigator = this.__debug_navigator || navigator;
    this.__debug_browserNavigator = navigator;
    /// #ENDDEBUG
    const minTrackerSize = hasProperty('ontouchstart') || (navigator.msPointerEnabled && navigator.msMaxTouchPoints || navigator.pointerEnabled && navigator.maxTouchPoints) ? 20 : 6;
    this._options.trackerR = r < minTrackerSize ? minTrackerSize : r;
    return this._options.trackerR;
  },

  _translateErrorBars(this: ChartPoint): void {
    const options = this._options;
    const { rotated, errorBars } = options;
    const translator = this._getValTranslator();

    if (!errorBars) {
      return;
    }

    if (_isDefined(this.lowError)) {
      this._lowErrorCoord = translator.translate(this.lowError);
    }
    if (_isDefined(this.highError)) {
      this._highErrorCoord = translator.translate(this.highError);
    }
    this._errorBarPos = Math.floor(rotated ? this.vy : this.vx);
    if (errorBars.type === 'stdDeviation') {
      this._baseErrorBarPos = this._lowErrorCoord
        + (this._highErrorCoord - this._lowErrorCoord) / 2;
    } else {
      this._baseErrorBarPos = rotated ? this.vx : this.vy;
    }
  },

  _translate(this: ChartPoint): void {
    const valTranslator = this._getValTranslator();
    const argTranslator = this._getArgTranslator();

    if (this._options.rotated) {
      this.x = valTranslator.translate(this.value, undefined, true);
      this.vx = this.x;
      this.y = argTranslator.translate(this.argument, undefined, true);
      this.vy = this.y;
      this.minX = valTranslator.translate(this.minValue, undefined, true);
      this.defaultX = valTranslator.translate(CANVAS_POSITION_DEFAULT);
    } else {
      this.y = valTranslator.translate(this.value, undefined, true);
      this.vy = this.y;
      this.x = argTranslator.translate(this.argument, undefined, true);
      this.vx = this.x;
      this.minY = valTranslator.translate(this.minValue, undefined, true);
      this.defaultY = valTranslator.translate(CANVAS_POSITION_DEFAULT);
    }
    this._translateErrorBars();
    this._calculateVisibility(this.x, this.y);
  },

  _updateData(this: PointInstance | PiePoint, data: PointData): void {
    this.originalValue = data.value;
    this.value = this.originalValue;
    this.properValue = this.originalValue;
    this.initialValue = this.originalValue;
    this.originalMinValue = _isDefined(data.minValue)
      ? data.minValue
      : CANVAS_POSITION_DEFAULT;
    this.minValue = this.originalMinValue;
    this.initialMinValue = this.originalMinValue;
  },

  _getImageSettings(image: PointImage): SvgAttributes {
    return {
      href: image.url || image.toString(),
      width: image.width || DEFAULT_IMAGE_WIDTH,
      height: image.height || DEFAULT_IMAGE_HEIGHT,
    };
  },

  getCrosshairData(this: PointInstance): CrosshairData {
    const r = this._options.rotated;
    const value = this.properValue;
    const { argument } = this;
    return {
      x: this.vx,
      y: this.vy,
      xValue: r ? value : argument,
      yValue: r ? argument : value,
      axis: this.series.axis,
    };
  },

  getPointRadius(this: SymbolPoint): number {
    const style = this._getStyle();
    const options = this._options;
    const { r } = style;
    const { symbol } = options;
    const isSquare = symbol === 'square';
    const isTriangle = symbol === 'triangle' || symbol === 'triangleDown' || symbol === 'triangleUp';
    if (options.visible && !options.image && r) {
      const extraSpace: number = style['stroke-width'] / 2;
      return (isSquare || isTriangle ? 1.4 * r : r) + extraSpace;
    }
    return 0;
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
  ): void {
    const options = this._options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let settings;
    const { image } = options;
    const visibility = !this.isVisible() ? { visibility: 'hidden' } : {};

    if (this._checkImage(image)) {
      settings = extend(
        {},
        { visibility: style.visibility },
        visibility,
        this._getImageSettings(image),
      );
    } else {
      settings = extend({}, style, visibility, {
        points: this._populatePointShape(options.symbol, style.r),
      });
    }

    if (!animationEnabled) {
      settings.translateX = this.x;
      settings.translateY = this.y;
    }

    this.graphic.attr(settings).sharp();
  },

  _getLabelFormatObject(this: PointInstance): PointFormatObject {
    return {
      argument: this.initialArgument,
      value: this.initialValue,
      originalArgument: this.originalArgument,
      originalValue: this.originalValue,
      seriesName: this.series.name,
      lowErrorValue: this.lowError,
      highErrorValue: this.highError,
      point: this,
    };
  },

  _getLabelPosition(this: PointInstance): 'left' | 'right' | 'top' | 'bottom' {
    const { rotated } = this._options;
    if (this.initialValue > 0) {
      return rotated ? 'right' : 'top';
    }
    return rotated ? 'left' : 'bottom';
  },

  _getFormatObject(
    this: PointInstance | PiePoint,
    tooltip: TooltipInstance,
  ): PointFormatObject {
    const labelFormatObject: PointFormatObject = this._label.getData();

    return extend(
      {},
      labelFormatObject,
      {
        argumentText: tooltip.formatValue(this.initialArgument, 'argument'),
        valueText: tooltip.formatValue(this.initialValue),
      },
      _isDefined(labelFormatObject.percent)
        ? { percentText: tooltip.formatValue(labelFormatObject.percent, 'percent') }
        : {},
      _isDefined(labelFormatObject.total)
        ? { totalText: tooltip.formatValue(labelFormatObject.total) }
        : {},
    );
  },

  getMarkerVisibility(this: PointInstance): boolean | undefined {
    return this._options.visible;
  },

  coordsIn(this: PointInstance, x: number, y: number): boolean {
    const trackerRadius = this._storeTrackerR();
    return (
      x >= this.x - trackerRadius
      && x <= this.x + trackerRadius
      && y >= this.y - trackerRadius
      && y <= this.y + trackerRadius
    );
  },

  getMinValue(this: PointInstance, noErrorBar?: boolean): ThemeValue {
    const errorBarOptions = this._options.errorBars;
    if (errorBarOptions && !noErrorBar) {
      const { displayMode } = errorBarOptions;
      const lowValue = displayMode !== 'high' && _isDefined(this.lowError) ? this.lowError : this.value;
      const highValue = displayMode !== 'low' && _isDefined(this.highError) ? this.highError : this.value;

      return lowValue < highValue ? lowValue : highValue;
    }
    return this.value;
  },

  getMaxValue(this: PointInstance, noErrorBar?: boolean): ThemeValue {
    const errorBarOptions = this._options.errorBars;
    if (errorBarOptions && !noErrorBar) {
      const { displayMode } = errorBarOptions;
      const lowValue = displayMode !== 'high' && _isDefined(this.lowError) ? this.lowError : this.value;
      const highValue = displayMode !== 'low' && _isDefined(this.highError) ? this.highError : this.value;

      return lowValue > highValue ? lowValue : highValue;
    }
    return this.value;
  },
};
