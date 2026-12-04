/* eslint-disable func-names */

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

const DEFAULT_FINANCIAL_TRACKER_MARGIN = 2;

export default _extend({}, barPoint, {
  _getContinuousPoints(
    this: ChartPoint,
    openCoord: number,
    closeCoord: number,
  ): (number | null)[] {
    const { x } = this;
    const createPoint = this._options.rotated
      ? function (pointX: number, pointY: number | null): (number | null)[] {
        return [pointY, pointX];
      }
      : function (pointX: number, pointY: number | null): (number | null)[] {
        return [pointX, pointY];
      };
    const { width } = this;
    const highCoord = this.highY;
    const max = Math.abs(highCoord - openCoord) < Math.abs(highCoord - closeCoord)
      ? openCoord
      : closeCoord;
    const min = max === closeCoord ? openCoord : closeCoord;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let points: (number | null)[];

    if (min === max) {
      points = createPoint(x, this.highY)
        .concat(createPoint(x, this.lowY))
        .concat(createPoint(x, this.closeY))
        .concat(createPoint(x - width / 2, this.closeY))
        .concat(createPoint(x + width / 2, this.closeY))
        .concat(createPoint(x, this.closeY));
    } else {
      points = createPoint(x, this.highY)
        .concat(createPoint(x, max))
        .concat(createPoint(x + width / 2, max))
        .concat(createPoint(x + width / 2, min))
        .concat(createPoint(x, min))
        .concat(createPoint(x, this.lowY))
        .concat(createPoint(x, min))
        .concat(createPoint(x - width / 2, min))
        .concat(createPoint(x - width / 2, max))
        .concat(createPoint(x, max));
    }

    return points;
  },

  _getCrockPoints(this: ChartPoint, y: number | null): (number | null)[] {
    const { x } = this;
    const createPoint = this._options.rotated
      ? function (pointX: number, pointY: number | null): (number | null)[] {
        return [pointY, pointX];
      }
      : function (pointX: number, pointY: number | null): (number | null)[] {
        return [pointX, pointY];
      };
    return createPoint(x, this.highY)
      .concat(createPoint(x, this.lowY))
      .concat(createPoint(x, y))
      .concat(createPoint(x - this.width / 2, y))
      .concat(createPoint(x + this.width / 2, y))
      .concat(createPoint(x, y));
  },

  _getPoints(this: ChartPoint): (number | null)[] {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let points: (number | null)[];
    const closeCoord = this.closeY;
    const openCoord = this.openY;

    if (closeCoord !== null && openCoord !== null) {
      points = this._getContinuousPoints(openCoord, closeCoord);
    } else if (openCoord === closeCoord) {
      points = [this.x, this.highY, this.x, this.lowY];
    } else {
      points = this._getCrockPoints(openCoord !== null ? openCoord : closeCoord);
    }

    return points;
  },

  getColor(this: FinancialPoint): string {
    const element = this.series.getRenderer?.()?.root?.element;

    return this._isReduction
      ? paintedColor(this._options.reduction.color, element)
      : paintedColor(this._styles.normal.stroke, element) || this.series.getColor();
  },

  _drawMarkerInGroup(
    this: ChartPoint,
    group: SvgElementInstance | undefined,
    attributes: SvgAttributes,
    renderer: RendererInstance,
  ): void {
    this.graphic = renderer.path(this._getPoints(), 'area').attr({ 'stroke-linecap': 'square' }).attr(attributes).data({ 'chart-data-point': this })
      .sharp()
      .append(group);
  },

  _fillStyle(this: FinancialPoint): void {
    const { styles } = this._options;
    if (this._isReduction && this._isPositive) {
      this._styles = styles.reductionPositive;
    } else if (this._isReduction) {
      this._styles = styles.reduction;
    } else if (this._isPositive) {
      this._styles = styles.positive;
    } else {
      this._styles = styles;
    }
  },

  _getMinTrackerWidth(this: ChartPoint): number {
    return 2 + 2 * this._styles.normal['stroke-width'];
  },

  correctCoordinates(this: ChartPoint, correctOptions: CorrectOptions): void {
    const minWidth = this._getMinTrackerWidth();
    const maxWidth = 10;
    let { width } = correctOptions;
    if (width < minWidth) {
      width = minWidth;
    } else if (width > maxWidth) {
      width = maxWidth;
    }

    this.width = width + (width % 2);
    this.xCorrection = correctOptions.offset;
  },

  _getMarkerGroup(this: FinancialPoint, group: MarkersGroup): SvgElementInstance | undefined {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let markerGroup: SvgElementInstance | undefined;

    if (this._isReduction && this._isPositive) {
      markerGroup = group.reductionPositiveMarkersGroup;
    } else if (this._isReduction) {
      markerGroup = group.reductionMarkersGroup;
    } else if (this._isPositive) {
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
    let { highY, lowY } = this;
    const { rotated } = this._options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let x;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let y;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let width;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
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
      x = Math.min(lowY, highY);
      y = this.x - this.width / 2;
      width = Math.abs(lowY - highY);
      height = this.width;
    } else {
      x = this.x - this.width / 2;
      y = Math.min(lowY, highY);
      width = this.width;
      height = Math.abs(lowY - highY);
    }

    return {
      x,
      y,
      width,
      height,
    };
  },

  _getGraphicBBox(this: ChartPoint, location?: LabelPointPosition): BBox {
    const { rotated } = this._options;
    const { x, width } = this;
    let { lowY, highY } = this;

    if (location) {
      const valVisibleArea = this.series.getValueAxis().getVisibleArea();
      highY = this._truncateCoord(highY, valVisibleArea);
      lowY = this._truncateCoord(lowY, valVisibleArea);
    }
    const bBox = {
      x: !rotated ? x - Math.round(width / 2) : lowY,
      y: !rotated ? highY : x - Math.round(width / 2),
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
    if (this.graphic) {
      const minValue = Math.min(this.lowY, this.highY);
      const maxValue = Math.max(this.lowY, this.highY);
      const visibleArea = this._getVisibleArea();
      const { rotated } = this._options;
      const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
      const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
      const min = Math.max(minVisible, minValue);
      const max = Math.min(maxVisible, maxValue);

      const centerCoord: TooltipParams = this.getCenterCoord();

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
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let x;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let y;
      const minValue = Math.min(this.lowY, this.highY);
      const maxValue = Math.max(this.lowY, this.highY);
      const visibleArea = this._getVisibleArea();
      const { rotated } = this._options;
      const minVisible = rotated ? visibleArea.minX : visibleArea.minY;
      const maxVisible = rotated ? visibleArea.maxX : visibleArea.maxY;
      const min = Math.max(minVisible, minValue);
      const max = Math.min(maxVisible, maxValue);
      const center = min + (max - min) / 2;

      if (rotated) {
        y = this.x;
        x = center;
      } else {
        x = this.x;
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
    const { rotated } = this._options;
    const origY = rotated ? x : y;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let yValue: number | null;
    const { argument } = this;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let coords: CrosshairData;
    let coord = 'low';

    if (Math.abs(this.lowY - origY) < Math.abs(Number(this.closeY) - origY)) {
      yValue = this.lowY;
    } else {
      yValue = this.closeY;
      coord = 'close';
    }

    if (Math.abs(Number(yValue) - origY) >= Math.abs(Number(this.openY) - origY)) {
      yValue = this.openY;
      coord = 'open';
    }

    if (Math.abs(Number(yValue) - origY) >= Math.abs(this.highY - origY)) {
      yValue = this.highY;
      coord = 'high';
    }

    if (rotated) {
      coords = {
        y: this.vy,
        x: yValue,
        xValue: this[`${coord}Value`],
        yValue: argument,
      };
    } else {
      coords = {
        x: this.vx,
        y: yValue,
        xValue: argument,
        yValue: this[`${coord}Value`],
      };
    }

    coords.axis = this.series.axis;

    return coords;
  },

  _updateData(this: ChartPoint, data: PointData): void {
    const label = this._label;
    const reductionColor = this._options.reduction.color;

    this.initialValue = data.reductionValue;
    this.value = this.initialValue;
    this.originalValue = data.value;

    this.originalLowValue = data.lowValue;
    this.lowValue = this.originalLowValue;

    this.originalHighValue = data.highValue;
    this.highValue = this.originalHighValue;

    this.originalOpenValue = data.openValue;
    this.openValue = this.originalOpenValue;

    this.originalCloseValue = data.closeValue;
    this.closeValue = this.originalCloseValue;

    this._isPositive = data.openValue < data.closeValue;
    this._isReduction = data.isReduction;

    if (this._isReduction) {
      label.setColor(reductionColor);
    }
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
    group?: MarkersGroup,
  ): void {
    const { graphic } = this;

    graphic.attr({ points: this._getPoints() }).smartAttr(style).sharp();
    if (group) {
      graphic.append(this._getMarkerGroup(group));
    }
  },

  _getLabelFormatObject(this: ChartPoint): PointFormatObject {
    return {
      openValue: this.openValue,
      highValue: this.highValue,
      lowValue: this.lowValue,
      closeValue: this.closeValue,
      reductionValue: this.initialValue,
      argument: this.initialArgument,
      value: this.initialValue,
      seriesName: this.series.name,
      originalOpenValue: this.originalOpenValue,
      originalCloseValue: this.originalCloseValue,
      originalLowValue: this.originalLowValue,
      originalHighValue: this.originalHighValue,
      originalArgument: this.originalArgument,
      point: this,
    };
  },

  _getFormatObject(this: ChartPoint, tooltip: TooltipInstance): PointFormatObject {
    const highValue = tooltip.formatValue(this.highValue);
    const openValue = tooltip.formatValue(this.openValue);
    const closeValue = tooltip.formatValue(this.closeValue);
    const lowValue = tooltip.formatValue(this.lowValue);
    const symbolMethods = symbolPoint;
    const formatObject = symbolMethods._getFormatObject.call(this, tooltip);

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
