/* eslint-disable no-bitwise */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { SeriesPoint } from '@js/common/charts';
import { noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { BBox, Coords } from '@ts/viz/core/types';
import type {
  ChartPoint,
  CrosshairData,
  OverlayCorrections,
  PointData,
  PointFormatObject,
  PointGraphic,
  PointImage,
  PointLabel,
  PointOptions,
  RangeImages,
  SymbolPoint,
  TooltipParams,
  TwoMarkersSettings,
} from '@ts/viz/series/points/base_point';
import type { LabelPointPosition, LabelRect } from '@ts/viz/series/points/label';
import { Label } from '@ts/viz/series/points/label';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const _extend = extend;

const _math = Math;
const _abs = _math.abs;
const _min = _math.min;
const _max = _math.max;
const _round = _math.round;

const DEFAULT_IMAGE_WIDTH = 20;
const DEFAULT_IMAGE_HEIGHT = 20;

export default _extend({}, symbolPoint, {
  deleteLabel(this: ChartPoint): void {
    const that = this;
    that._topLabel.dispose();
    // @ts-expect-error deleteLabel() drops the labels until _updateLabelOptions() creates new ones
    that._topLabel = null;

    that._bottomLabel.dispose();
    // @ts-expect-error deleteLabel() drops the labels until _updateLabelOptions() creates new ones
    that._bottomLabel = null;
  },

  hideMarker(this: ChartPoint, type: 'top' | 'bottom'): void {
    const { graphic } = this;
    const marker = graphic && graphic[`${type}Marker`];
    const label = this[`_${type}Label`];

    if (marker && marker.attr('visibility') !== 'hidden') {
      marker.attr({ visibility: 'hidden' });
    }

    label.draw(false);
  },

  setInvisibility(this: ChartPoint): void {
    this.hideMarker('top');
    this.hideMarker('bottom');
  },

  clearVisibility(this: ChartPoint): void {
    const that = this;
    const { graphic } = that;
    const topMarker = graphic && graphic.topMarker;
    const bottomMarker = graphic && graphic.bottomMarker;

    if (topMarker && topMarker.attr('visibility')) {
      topMarker.attr({ visibility: null });
    }
    if (bottomMarker && bottomMarker.attr('visibility')) {
      bottomMarker.attr({ visibility: null });
    }
  },

  clearMarker(this: ChartPoint): void {
    const that = this;
    const { graphic } = that;
    const topMarker = graphic && graphic.topMarker;
    const bottomMarker = graphic && graphic.bottomMarker;
    const emptySettings = that._emptySettings;

    if (topMarker) {
      topMarker.attr(emptySettings);
    }
    if (bottomMarker) {
      bottomMarker.attr(emptySettings);
    }
  },

  _getLabelPosition(this: ChartPoint, markerType?: LabelPointPosition): string {
    let position: string;
    const labelsInside = this._options.label.position === 'inside';

    if (!this._options.rotated) {
      position = Number(markerType === 'top') ^ Number(labelsInside) ? 'top' : 'bottom';
    } else {
      position = Number(markerType === 'top') ^ Number(labelsInside) ? 'right' : 'left';
    }

    return position;
  },

  _getLabelMinFormatObject(this: ChartPoint): PointFormatObject {
    const that = this;
    return {
      index: 0,
      argument: that.initialArgument,
      value: that.initialMinValue,
      seriesName: that.series.name,
      originalValue: that.originalMinValue,
      originalArgument: that.originalArgument,
      point: that,
    };
  },

  _updateLabelData(this: ChartPoint): void {
    const maxFormatObject = this._getLabelFormatObject();
    maxFormatObject.index = 1;
    this._topLabel.setData(maxFormatObject);
    this._bottomLabel.setData(this._getLabelMinFormatObject());
  },

  _updateLabelOptions(this: ChartPoint): void {
    const that = this;
    const options = this._options.label;

    if (!that._topLabel || !that._bottomLabel) {
      that._createLabel();
    }
    that._topLabel.setOptions(options);
    that._bottomLabel.setOptions(options);
  },

  _createLabel(this: ChartPoint): void {
    const options = {
      renderer: this.series._renderer,
      labelsGroup: this.series._labelsGroup,
      point: this,
    };
    this._topLabel = new Label(options);
    this._bottomLabel = new Label(options);
  },

  _getGraphicBBox(this: SymbolPoint, location?: LabelPointPosition): BBox {
    const options = this._options;
    const images = this._getImage(options.image);
    const image = location === 'top' ? this._checkImage(images.top) : this._checkImage(images.bottom);
    let bBox: BBox;
    const coord = this._getPositionFromLocation(location);

    if (options.visible) {
      bBox = image
        ? this._getImageBBox(coord.x, coord.y)
        : this._getSymbolBBox(coord.x, coord.y, options.styles.normal.r);
    } else {
      bBox = {
        x: coord.x, y: coord.y, width: 0, height: 0,
      };
    }

    return bBox;
  },

  _getPositionFromLocation(this: ChartPoint, location?: LabelPointPosition): Coords {
    let x;
    let y;
    const isTop = location === 'top';
    if (!this._options.rotated) {
      x = this.x;
      y = isTop ? _min(this.y, this.minY) : _max(this.y, this.minY);
    } else {
      x = isTop ? _max(this.x, this.minX) : _min(this.x, this.minX);
      y = this.y;
    }
    return { x, y };
  },

  _checkOverlay(bottomCoord: number, topCoord: number, topValue: number): boolean {
    return bottomCoord < topCoord + topValue;
  },

  _getOverlayCorrections(
    this: ChartPoint,
    topCoords: LabelRect,
    bottomCoords: LabelRect,
  ): OverlayCorrections {
    const { rotated } = this._options;
    const coordSelector = !rotated ? 'y' : 'x';
    const valueSelector = !rotated ? 'height' : 'width';
    const visibleArea = this.series.getValueAxis().getVisibleArea();
    const minBound = visibleArea[0];
    const maxBound = visibleArea[1];
    let delta = _round(
      (topCoords[coordSelector] + topCoords[valueSelector] - bottomCoords[coordSelector]) / 2,
    );
    let coord1 = topCoords[coordSelector] - delta;
    let coord2 = bottomCoords[coordSelector] + delta;

    if (coord1 < minBound) {
      delta = minBound - coord1;
      coord1 += delta;
      coord2 += delta;
    } else if (coord2 + bottomCoords[valueSelector] > maxBound) {
      delta = maxBound - coord2 - bottomCoords[valueSelector];
      coord1 += delta;
      coord2 += delta;
    }

    return { coord1, coord2 };
  },

  _checkLabelsOverlay(this: ChartPoint, topLocation?: LabelPointPosition): void {
    const that = this;
    const topCoords = that._topLabel.getBoundingRect();
    const bottomCoords = that._bottomLabel.getBoundingRect();
    let corrections: OverlayCorrections | Record<string, never> = {};

    if (!that._options.rotated) {
      if (topLocation === 'top') {
        if (this._checkOverlay(bottomCoords.y, topCoords.y, topCoords.height)) {
          corrections = this._getOverlayCorrections(topCoords, bottomCoords);
          that._topLabel.shift(topCoords.x, corrections.coord1);
          that._bottomLabel.shift(bottomCoords.x, corrections.coord2);
        }
      } else if (this._checkOverlay(topCoords.y, bottomCoords.y, bottomCoords.height)) {
        corrections = this._getOverlayCorrections(bottomCoords, topCoords);
        that._topLabel.shift(topCoords.x, corrections.coord2);
        that._bottomLabel.shift(bottomCoords.x, corrections.coord1);
      }
    } else if (topLocation === 'top') {
      if (this._checkOverlay(topCoords.x, bottomCoords.x, bottomCoords.width)) {
        corrections = this._getOverlayCorrections(bottomCoords, topCoords);
        that._topLabel.shift(corrections.coord2, topCoords.y);
        that._bottomLabel.shift(corrections.coord1, bottomCoords.y);
      }
    } else if (this._checkOverlay(bottomCoords.x, topCoords.x, topCoords.width)) {
      corrections = this._getOverlayCorrections(topCoords, bottomCoords);
      that._topLabel.shift(corrections.coord1, topCoords.y);
      that._bottomLabel.shift(corrections.coord2, bottomCoords.y);
    }
  },

  _drawLabel(this: ChartPoint): void {
    const that = this;
    const labels: InstanceType<typeof Label>[] = [];
    const notInverted = that._options.rotated ? that.x >= that.minX : that.y < that.minY;
    const customVisibility = that._getCustomLabelVisibility();
    const topLabel = that._topLabel;
    const bottomLabel = that._bottomLabel;

    topLabel.pointPosition = notInverted ? 'top' : 'bottom';
    bottomLabel.pointPosition = notInverted ? 'bottom' : 'top';

    if (
      (that.series.getLabelVisibility() || customVisibility)
      && that.hasValue()
      && customVisibility !== false
    ) {
      if (that.visibleTopMarker !== false) {
        labels.push(topLabel);
      }
      if (that.visibleBottomMarker !== false) {
        labels.push(bottomLabel);
      }

      each(labels, (_, label) => {
        label.draw(true);
      });

      that._checkLabelsOverlay(that._topLabel.pointPosition);
    } else {
      topLabel.draw(false);
      bottomLabel.draw(false);
    }
  },

  _getImage(imageOption: SeriesPoint['image']): RangeImages {
    const image: RangeImages = {};

    if (_isDefined(imageOption)) {
      if (typeof imageOption === 'string') {
        image.top = imageOption;
        image.bottom = imageOption;
      } else {
        image.top = {
          url: typeof imageOption.url === 'string' ? imageOption.url : imageOption.url && imageOption.url.rangeMaxPoint,
          width: typeof imageOption.width === 'number' ? imageOption.width : imageOption.width && imageOption.width.rangeMaxPoint,
          height: typeof imageOption.height === 'number' ? imageOption.height : imageOption.height && imageOption.height.rangeMaxPoint,
        };
        image.bottom = {
          url: typeof imageOption.url === 'string' ? imageOption.url : imageOption.url && imageOption.url.rangeMinPoint,
          width: typeof imageOption.width === 'number' ? imageOption.width : imageOption.width && imageOption.width.rangeMinPoint,
          height: typeof imageOption.height === 'number' ? imageOption.height : imageOption.height && imageOption.height.rangeMinPoint,
        };
      }
    }
    return image;
  },

  _checkSymbol(
    this: ChartPoint,
    oldOptions: PointOptions,
    newOptions: PointOptions,
  ): boolean {
    const that = this;
    const oldSymbol = oldOptions.symbol;
    const newSymbol = newOptions.symbol;
    const symbolChanged = (oldSymbol === 'circle' && newSymbol !== 'circle') || (oldSymbol !== 'circle' && newSymbol === 'circle');
    const oldImages = that._getImage(oldOptions.image);
    const newImages = that._getImage(newOptions.image);
    const topImageChanged = that._checkImage(oldImages.top) !== that._checkImage(newImages.top);
    const bottomImageChanged = that._checkImage(oldImages.bottom)
      !== that._checkImage(newImages.bottom);

    return symbolChanged || topImageChanged || bottomImageChanged;
  },

  _getSettingsForTwoMarkers(this: ChartPoint, style: SvgAttributes): TwoMarkersSettings {
    const that = this;
    const options = that._options;
    const x = options.rotated ? _min(that.x, that.minX) : that.x;
    const y = options.rotated ? that.y : _min(that.y, that.minY);
    const radius = style.r;
    const points = that._populatePointShape(options.symbol, radius);
    const settings = {
      top: _extend({ translateX: x + that.width, translateY: y, r: radius }, style),
      bottom: _extend({ translateX: x, translateY: y + that.height, r: radius }, style),
    };

    if (points) {
      settings.top.points = points;
      settings.bottom.points = points;
    }

    return settings;
  },

  _hasGraphic(this: ChartPoint): SvgElementInstance | null | undefined {
    return this.graphic && this.graphic.topMarker && this.graphic.bottomMarker;
  },

  _drawOneMarker(
    this: ChartPoint & { graphic: PointGraphic },
    renderer: RendererInstance | undefined,
    markerType: 'topMarker' | 'bottomMarker',
    imageSettings: PointImage | undefined,
    settings: SvgAttributes,
  ): void {
    const that = this;
    const { graphic } = that;
    if (graphic[markerType]) {
      that._updateOneMarker(markerType, settings);
    } else {
      graphic[markerType] = that._createMarker(
        renderer as RendererInstance,
        graphic,
        imageSettings,
        settings,
      );
    }
  },

  _drawMarker(
    this: ChartPoint,
    renderer: RendererInstance | undefined,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
    firstDrawing?: boolean,
    style?: SvgAttributes,
  ): void {
    const that = this;
    const settings = that._getSettingsForTwoMarkers(style || that._getStyle());
    const image = that._getImage(that._options.image);

    if (that._checkImage(image.top)) {
      settings.top = that._getImageSettings(settings.top, image.top);
    }
    if (that._checkImage(image.bottom)) {
      settings.bottom = that._getImageSettings(settings.bottom, image.bottom);
    }

    // @ts-expect-error _updateMarker() redraws without a renderer, the graphic exists then
    that.graphic = that.graphic || renderer.g().append(group);
    if (that.visibleTopMarker) {
      that._drawOneMarker(renderer, 'topMarker', image.top, settings.top);
    }
    if (that.visibleBottomMarker) {
      that._drawOneMarker(renderer, 'bottomMarker', image.bottom, settings.bottom);
    }
  },

  _getSettingsForTracker(this: ChartPoint, radius: number): SvgAttributes {
    const that = this;
    const { rotated } = that._options;

    return {
      translateX: rotated ? _min(that.x, that.minX) - radius : that.x - radius,
      translateY: rotated ? that.y - radius : _min(that.y, that.minY) - radius,
      width: that.width + 2 * radius,
      height: that.height + 2 * radius,
    };
  },

  isInVisibleArea(this: ChartPoint): boolean {
    const that = this;
    const { rotated } = that._options;
    const argument = !rotated ? that.x : that.y;
    const maxValue = !rotated ? _max(that.minY, that.y) : _max(that.minX, that.x);
    const minValue = !rotated ? _min(that.minY, that.y) : _min(that.minX, that.x);
    let tmp;
    let visibleTopMarker;
    let visibleBottomMarker;
    let visibleRangeArea = true;

    const visibleArgArea = that.series.getArgumentAxis().getVisibleArea();
    const visibleValArea = that.series.getValueAxis().getVisibleArea();

    const notVisibleByArg = (visibleArgArea[1] < argument) || (visibleArgArea[0] > argument);
    const notVisibleByVal = (visibleValArea[0] > minValue && visibleValArea[0] > maxValue)
      || (visibleValArea[1] < minValue && visibleValArea[1] < maxValue);

    if (notVisibleByArg || notVisibleByVal) {
      visibleTopMarker = false;
      visibleBottomMarker = false;
      visibleRangeArea = false;
    } else {
      visibleTopMarker = (visibleValArea[0] <= minValue) && (visibleValArea[1] > minValue);
      visibleBottomMarker = (visibleValArea[0] < maxValue) && (visibleValArea[1] >= maxValue);
      if (rotated) {
        tmp = visibleTopMarker;
        visibleTopMarker = visibleBottomMarker;
        visibleBottomMarker = tmp;
      }
    }
    that.visibleTopMarker = visibleTopMarker;
    that.visibleBottomMarker = visibleBottomMarker;

    return visibleRangeArea;
  },

  getTooltipParams(this: ChartPoint): TooltipParams {
    const that = this;
    let x;
    let y;
    const { rotated } = that._options;
    const minValue = !rotated ? _min(that.y, that.minY) : _min(that.x, that.minX);
    const side = !rotated ? 'height' : 'width';
    const visibleArea = that._getVisibleArea();
    const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
    const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
    const min = _max(minVisible, minValue);
    const max = _min(maxVisible, minValue + that[side]);

    if (!rotated) {
      x = that.x;
      y = min + (max - min) / 2;
    } else {
      y = that.y;
      x = min + (max - min) / 2;
    }
    return { x, y, offset: 0 };
  },

  _translate(this: ChartPoint): void {
    const that = this;
    const { rotated } = that._options;
    symbolPoint._translate.call(that);

    that.height = rotated ? 0 : _abs(that.minY - that.y);
    that.width = rotated ? _abs(that.x - that.minX) : 0;
  },

  hasCoords(this: ChartPoint): boolean {
    return symbolPoint.hasCoords.call(this) && !(this.minX === null || this.minY === null);
  },

  _updateData(this: ChartPoint, data: PointData): void {
    const that = this;
    symbolPoint._updateData.call(that, data);
    that.originalMinValue = data.minValue;
    that.minValue = that.originalMinValue;
    that.initialMinValue = that.originalMinValue;
  },

  _getImageSettings(settings: SvgAttributes, image: PointImage): SvgAttributes {
    return {
      href: image.url || image.toString(),
      width: image.width || DEFAULT_IMAGE_WIDTH,
      height: image.height || DEFAULT_IMAGE_HEIGHT,
      translateX: settings.translateX,
      translateY: settings.translateY,
    };
  },

  getCrosshairData(this: ChartPoint, x: number, y: number): CrosshairData {
    const that = this;
    const { rotated } = that._options;
    const {
      minX, minY, vx, vy, value, minValue, argument,
    } = that;
    const coords = {
      axis: that.series.axis,
      x: vx,
      y: vy,
      yValue: value,
      xValue: argument,
    };

    if (rotated) {
      coords.yValue = argument;
      if (_abs(vx - x) < _abs(minX - x)) {
        coords.xValue = value;
      } else {
        coords.x = minX;
        coords.xValue = minValue;
      }
    } else if (_abs(vy - y) >= _abs(minY - y)) {
      coords.y = minY;
      coords.yValue = minValue;
    }
    return coords;
  },

  _updateOneMarker(
    this: ChartPoint,
    markerType: 'topMarker' | 'bottomMarker',
    settings: SvgAttributes,
  ): void {
    if (this.graphic && this.graphic[markerType]) {
      this.graphic[markerType].attr(settings);
    }
  },

  _updateMarker(
    this: ChartPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
  ): void {
    this._drawMarker(undefined, undefined, false, false, style);
  },

  _getFormatObject(this: ChartPoint, tooltip: TooltipInstance): PointFormatObject {
    const that = this;
    const { initialMinValue, initialValue, initialArgument } = that;
    const minValue = tooltip.formatValue(initialMinValue, undefined, that.series.valueType);
    const value = tooltip.formatValue(initialValue, undefined, that.series.valueType);

    return {
      argument: initialArgument,
      argumentText: tooltip.formatValue(initialArgument, 'argument', that.series.argumentType),
      valueText: `${minValue} - ${value}`,
      rangeValue1Text: minValue,
      rangeValue2Text: value,
      rangeValue1: initialMinValue,
      rangeValue2: initialValue,
      seriesName: that.series.name,
      point: that,
      originalMinValue: that.originalMinValue,
      originalValue: that.originalValue,
      originalArgument: that.originalArgument,
    };
  },

  getLabel(this: ChartPoint): PointLabel[] {
    return [this._topLabel, this._bottomLabel];
  },

  getLabels(this: ChartPoint): PointLabel[] {
    return [this._topLabel, this._bottomLabel];
  },

  getBoundingRect: noop,

  coordsIn(this: ChartPoint, x: number, y: number): boolean {
    const trackerRadius = this._storeTrackerR();
    const xCond = (x >= this.x - trackerRadius) && (x <= this.x + trackerRadius);
    const yCond = (y >= this.y - trackerRadius) && (y <= this.y + trackerRadius);

    if (this._options.rotated) {
      return yCond && (xCond || (x >= this.minX - trackerRadius && x <= this.minX + trackerRadius));
    }
    return xCond && (yCond || (y >= this.minY - trackerRadius && y <= this.minY + trackerRadius));
  },

  getMaxValue(this: ChartPoint): ThemeValue {
    if (this.series.valueAxisType !== 'discrete') {
      return this.minValue > this.value ? this.minValue : this.value;
    }
    return this.value;
  },

  getMinValue(this: ChartPoint): ThemeValue {
    if (this.series.valueAxisType !== 'discrete') {
      return this.minValue < this.value ? this.minValue : this.value;
    }
    return this.minValue;
  },
});
