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

const DEFAULT_IMAGE_WIDTH = 20;
const DEFAULT_IMAGE_HEIGHT = 20;

export default extend({}, symbolPoint, {
  deleteLabel(this: ChartPoint): void {
    this._topLabel.dispose();
    // @ts-expect-error deleteLabel() drops the labels until _updateLabelOptions() creates new ones
    this._topLabel = null;

    this._bottomLabel.dispose();
    // @ts-expect-error deleteLabel() drops the labels until _updateLabelOptions() creates new ones
    this._bottomLabel = null;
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
    const { graphic } = this;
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
    const { graphic } = this;
    const topMarker = graphic && graphic.topMarker;
    const bottomMarker = graphic && graphic.bottomMarker;
    const emptySettings = this._emptySettings;

    if (topMarker) {
      topMarker.attr(emptySettings);
    }
    if (bottomMarker) {
      bottomMarker.attr(emptySettings);
    }
  },

  _getLabelPosition(this: ChartPoint, markerType?: LabelPointPosition): string {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let position: string;
    const labelsInside = this._options.label.position === 'inside';

    if (!this._options.rotated) {
      position = (markerType === 'top') !== labelsInside ? 'top' : 'bottom';
    } else {
      position = (markerType === 'top') !== labelsInside ? 'right' : 'left';
    }

    return position;
  },

  _getLabelMinFormatObject(this: ChartPoint): PointFormatObject {
    return {
      index: 0,
      argument: this.initialArgument,
      value: this.initialMinValue,
      seriesName: this.series.name,
      originalValue: this.originalMinValue,
      originalArgument: this.originalArgument,
      point: this,
    };
  },

  _updateLabelData(this: ChartPoint): void {
    const maxFormatObject = this._getLabelFormatObject();
    maxFormatObject.index = 1;
    this._topLabel.setData(maxFormatObject);
    this._bottomLabel.setData(this._getLabelMinFormatObject());
  },

  _updateLabelOptions(this: ChartPoint): void {
    const options = this._options.label;

    if (!this._topLabel || !this._bottomLabel) {
      this._createLabel();
    }
    this._topLabel.setOptions(options);
    this._bottomLabel.setOptions(options);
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
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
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
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let x;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let y;
    const isTop = location === 'top';
    if (!this._options.rotated) {
      x = this.x;
      y = isTop ? Math.min(this.y, this.minY) : Math.max(this.y, this.minY);
    } else {
      x = isTop ? Math.max(this.x, this.minX) : Math.min(this.x, this.minX);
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
    let delta = Math.round(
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
    const topCoords = this._topLabel.getBoundingRect();
    const bottomCoords = this._bottomLabel.getBoundingRect();
    let corrections: OverlayCorrections | Record<string, never> = {};

    if (!this._options.rotated) {
      if (topLocation === 'top') {
        if (this._checkOverlay(bottomCoords.y, topCoords.y, topCoords.height)) {
          corrections = this._getOverlayCorrections(topCoords, bottomCoords);
          this._topLabel.shift(topCoords.x, corrections.coord1);
          this._bottomLabel.shift(bottomCoords.x, corrections.coord2);
        }
      } else if (this._checkOverlay(topCoords.y, bottomCoords.y, bottomCoords.height)) {
        corrections = this._getOverlayCorrections(bottomCoords, topCoords);
        this._topLabel.shift(topCoords.x, corrections.coord2);
        this._bottomLabel.shift(bottomCoords.x, corrections.coord1);
      }
    } else if (topLocation === 'top') {
      if (this._checkOverlay(topCoords.x, bottomCoords.x, bottomCoords.width)) {
        corrections = this._getOverlayCorrections(bottomCoords, topCoords);
        this._topLabel.shift(corrections.coord2, topCoords.y);
        this._bottomLabel.shift(corrections.coord1, bottomCoords.y);
      }
    } else if (this._checkOverlay(bottomCoords.x, topCoords.x, topCoords.width)) {
      corrections = this._getOverlayCorrections(topCoords, bottomCoords);
      this._topLabel.shift(corrections.coord1, topCoords.y);
      this._bottomLabel.shift(corrections.coord2, bottomCoords.y);
    }
  },

  _drawLabel(this: ChartPoint): void {
    const labels: InstanceType<typeof Label>[] = [];
    const notInverted = this._options.rotated ? this.x >= this.minX : this.y < this.minY;
    const customVisibility = this._getCustomLabelVisibility();
    const topLabel = this._topLabel;
    const bottomLabel = this._bottomLabel;

    topLabel.pointPosition = notInverted ? 'top' : 'bottom';
    bottomLabel.pointPosition = notInverted ? 'bottom' : 'top';

    if (
      (this.series.getLabelVisibility() || customVisibility)
      && this.hasValue()
      && customVisibility !== false
    ) {
      if (this.visibleTopMarker !== false) {
        labels.push(topLabel);
      }
      if (this.visibleBottomMarker !== false) {
        labels.push(bottomLabel);
      }

      each(labels, (_, label) => {
        label.draw(true);
      });

      this._checkLabelsOverlay(this._topLabel.pointPosition);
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
    const oldSymbol = oldOptions.symbol;
    const newSymbol = newOptions.symbol;
    const symbolChanged = (oldSymbol === 'circle' && newSymbol !== 'circle') || (oldSymbol !== 'circle' && newSymbol === 'circle');
    const oldImages = this._getImage(oldOptions.image);
    const newImages = this._getImage(newOptions.image);
    const topImageChanged = this._checkImage(oldImages.top) !== this._checkImage(newImages.top);
    const bottomImageChanged = this._checkImage(oldImages.bottom)
      !== this._checkImage(newImages.bottom);

    return symbolChanged || topImageChanged || bottomImageChanged;
  },

  _getSettingsForTwoMarkers(this: ChartPoint, style: SvgAttributes): TwoMarkersSettings {
    const options = this._options;
    const x = options.rotated ? Math.min(this.x, this.minX) : this.x;
    const y = options.rotated ? this.y : Math.min(this.y, this.minY);
    const radius = style.r;
    const points = this._populatePointShape(options.symbol, radius);
    const settings = {
      top: extend({ translateX: x + this.width, translateY: y, r: radius }, style),
      bottom: extend({ translateX: x, translateY: y + this.height, r: radius }, style),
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
    const { graphic } = this;
    if (graphic[markerType]) {
      this._updateOneMarker(markerType, settings);
    } else {
      graphic[markerType] = this._createMarker(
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
    const settings = this._getSettingsForTwoMarkers(style || this._getStyle());
    const image = this._getImage(this._options.image);

    if (this._checkImage(image.top)) {
      settings.top = this._getImageSettings(settings.top, image.top);
    }
    if (this._checkImage(image.bottom)) {
      settings.bottom = this._getImageSettings(settings.bottom, image.bottom);
    }

    // @ts-expect-error _updateMarker() redraws without a renderer, the graphic exists then
    this.graphic = this.graphic || renderer.g().append(group);
    if (this.visibleTopMarker) {
      this._drawOneMarker(renderer, 'topMarker', image.top, settings.top);
    }
    if (this.visibleBottomMarker) {
      this._drawOneMarker(renderer, 'bottomMarker', image.bottom, settings.bottom);
    }
  },

  _getSettingsForTracker(this: ChartPoint, radius: number): SvgAttributes {
    const { rotated } = this._options;

    return {
      translateX: rotated ? Math.min(this.x, this.minX) - radius : this.x - radius,
      translateY: rotated ? this.y - radius : Math.min(this.y, this.minY) - radius,
      width: this.width + 2 * radius,
      height: this.height + 2 * radius,
    };
  },

  isInVisibleArea(this: ChartPoint): boolean {
    const { rotated } = this._options;
    const argument = !rotated ? this.x : this.y;
    const maxValue = !rotated ? Math.max(this.minY, this.y) : Math.max(this.minX, this.x);
    const minValue = !rotated ? Math.min(this.minY, this.y) : Math.min(this.minX, this.x);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let visibleTopMarker;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let visibleBottomMarker;
    let visibleRangeArea = true;

    const visibleArgArea = this.series.getArgumentAxis().getVisibleArea();
    const visibleValArea = this.series.getValueAxis().getVisibleArea();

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
        const tmp = visibleTopMarker;
        visibleTopMarker = visibleBottomMarker;
        visibleBottomMarker = tmp;
      }
    }
    this.visibleTopMarker = visibleTopMarker;
    this.visibleBottomMarker = visibleBottomMarker;

    return visibleRangeArea;
  },

  getTooltipParams(this: ChartPoint): TooltipParams {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let x;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let y;
    const { rotated } = this._options;
    const minValue = !rotated ? Math.min(this.y, this.minY) : Math.min(this.x, this.minX);
    const side = !rotated ? 'height' : 'width';
    const visibleArea = this._getVisibleArea();
    const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
    const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
    const min = Math.max(minVisible, minValue);
    const max = Math.min(maxVisible, minValue + this[side]);

    if (!rotated) {
      x = this.x;
      y = min + (max - min) / 2;
    } else {
      y = this.y;
      x = min + (max - min) / 2;
    }
    return { x, y, offset: 0 };
  },

  _translate(this: ChartPoint): void {
    const { rotated } = this._options;
    symbolPoint._translate.call(this);

    this.height = rotated ? 0 : Math.abs(this.minY - this.y);
    this.width = rotated ? Math.abs(this.x - this.minX) : 0;
  },

  hasCoords(this: ChartPoint): boolean {
    return symbolPoint.hasCoords.call(this) && !(this.minX === null || this.minY === null);
  },

  _updateData(this: ChartPoint, data: PointData): void {
    symbolPoint._updateData.call(this, data);
    this.originalMinValue = data.minValue;
    this.minValue = this.originalMinValue;
    this.initialMinValue = this.originalMinValue;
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
    const { rotated } = this._options;
    const {
      minX, minY, vx, vy, value, minValue, argument,
    } = this;
    const coords = {
      axis: this.series.axis,
      x: vx,
      y: vy,
      yValue: value,
      xValue: argument,
    };

    if (rotated) {
      coords.yValue = argument;
      if (Math.abs(vx - x) < Math.abs(minX - x)) {
        coords.xValue = value;
      } else {
        coords.x = minX;
        coords.xValue = minValue;
      }
    } else if (Math.abs(vy - y) >= Math.abs(minY - y)) {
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
    const { initialMinValue, initialValue, initialArgument } = this;
    const minValue = tooltip.formatValue(initialMinValue, undefined, this.series.valueType);
    const value = tooltip.formatValue(initialValue, undefined, this.series.valueType);

    return {
      argument: initialArgument,
      argumentText: tooltip.formatValue(initialArgument, 'argument', this.series.argumentType),
      valueText: `${minValue} - ${value}`,
      rangeValue1Text: minValue,
      rangeValue2Text: value,
      rangeValue1: initialMinValue,
      rangeValue2: initialValue,
      seriesName: this.series.name,
      point: this,
      originalMinValue: this.originalMinValue,
      originalValue: this.originalValue,
      originalArgument: this.originalArgument,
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
