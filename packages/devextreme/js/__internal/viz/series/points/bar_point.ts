import { extend } from '@ts/core/utils/extend';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { BBox, Coords } from '@ts/viz/core/types';
import type {
  BarPoint,
  ChartPoint,
  CorrectOptions,
  DrawnPoint,
  PointGraphic,
  PointLabel,
  TooltipParams,
} from '@ts/viz/series/points/base_point';
import type { LabelPointPosition } from '@ts/viz/series/points/label';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const CANVAS_POSITION_DEFAULT = 'canvas_position_default';
const DEFAULT_BAR_TRACKER_SIZE = 9;
const CORRECTING_BAR_TRACKER_VALUE = 4;
const RIGHT = 'right';
const LEFT = 'left';
const TOP = 'top';
const BOTTOM = 'bottom';

function getLabelOrientation(point: ChartPoint): 'top' | 'bottom' {
  const { initialValue } = point;
  const { invert } = point._getValTranslator().getBusinessRange();
  const isDiscreteValue = point.series.valueAxisType === 'discrete';
  const isFullStacked = point.series.isFullStackedSeries();
  const notAxisInverted = (!isDiscreteValue && ((initialValue >= 0 && !invert)
                || (initialValue < 0 && invert)))
                || (isDiscreteValue && !invert)
                || isFullStacked;
  return notAxisInverted ? TOP : BOTTOM;
}

export default extend({}, symbolPoint, {

  correctCoordinates(this: ChartPoint, correctOptions: CorrectOptions): void {
    const correction = Math.floor(correctOptions.offset - (correctOptions.width / 2));

    if (this._options.rotated) {
      this.height = correctOptions.width;
      this.yCorrection = correction;
      this.xCorrection = null;
    } else {
      this.width = correctOptions.width;
      this.xCorrection = correction;
      this.yCorrection = null;
    }
  },

  _calculateVisibility(
    this: ChartPoint,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const {
      minX, maxX, minY, maxY,
    } = this._getVisibleArea();

    this.inVisibleArea = minX <= x + width && maxX >= x && minY <= y + height && maxY >= y;
  },

  _cacheVisibility(
    this: ChartPoint,
    x: number,
    y: number,
    minY: number,
    rotated?: boolean,
  ): void {
    const size = Math.abs(y - minY);
    const clampedY = Math.min(y, minY);

    if (rotated) {
      this._calculateVisibility(clampedY, x, size, this.height);
    } else {
      this._calculateVisibility(x, clampedY, this.width, size);
    }
  },

  _getGraphicBBox(this: ChartPoint, location?: LabelPointPosition): BBox {
    const bBox = {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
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

  _getLabelConnector(this: ChartPoint, location?: LabelPointPosition): BBox {
    return this._getGraphicBBox(location);
  },

  _getLabelPosition(this: ChartPoint): string {
    let position: string = getLabelOrientation(this);
    if (this._options.rotated) {
      position = position === TOP ? RIGHT : LEFT;
    }
    return position;
  },

  _getLabelCoords(this: ChartPoint, label: PointLabel): Coords {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let coords: Coords;

    if (this.initialValue === 0 && this.series.isFullStackedSeries()) {
      if (!this._options.rotated) {
        coords = this._getLabelCoordOfPosition(label, TOP);
      } else {
        coords = this._getLabelCoordOfPosition(label, RIGHT);
      }
    } else if (label.getLayoutOptions().position === 'inside') {
      coords = this._getLabelCoordOfPosition(label, 'inside');
    } else {
      coords = symbolPoint._getLabelCoords.call(this, label);
    }
    return coords;
  },

  _drawLabel(this: ChartPoint): void {
    this._label.pointPosition = this._label.getLayoutOptions().position !== 'inside' && getLabelOrientation(this);
    symbolPoint._drawLabel.call(this);
  },

  hideInsideLabel(this: ChartPoint, label: PointLabel, coord: Coords): boolean {
    const graphicBBox = this._getGraphicBBox();
    const labelBBox = label.getBoundingRect();

    if (this._options.resolveLabelsOverlapping) {
      if (
        ((coord.y <= graphicBBox.y
          && coord.y + labelBBox.height >= graphicBBox.y + graphicBBox.height)
          || (coord.x <= graphicBBox.x
            && coord.x + labelBBox.width >= graphicBBox.x + graphicBBox.width))
        && !(
          coord.y > graphicBBox.y + graphicBBox.height
          || coord.y + labelBBox.height < graphicBBox.y
          || coord.x > graphicBBox.x + graphicBBox.width
          || coord.x + labelBBox.width < graphicBBox.x
        )
      ) {
        label.draw(false);
        return true;
      }
    }

    return false;
  },

  _showForZeroValues(this: ChartPoint): unknown {
    return this._options.label.showForZeroValues || this.initialValue;
  },

  _drawMarker(
    this: BarPoint,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
  ): void {
    const style = this._getStyle();
    const r = this._options.cornerRadius;
    const { rotated } = this._options;
    let {
      x, y, width, height,
    } = this.getMarkerCoords();

    if (animationEnabled) {
      if (rotated) {
        width = 0;
        x = this.defaultX;
      } else {
        height = 0;
        y = this.defaultY;
      }
    }

    this.graphic = renderer.rect(x, y, width, height)
      .attr({ rx: r, ry: r })
      .smartAttr(style)
      .data({ 'chart-data-point': this })
      .append(group);
  },

  _getSettingsForTracker(this: ChartPoint): BBox {
    let {
      y, height, x, width,
    } = this;

    if (this._options.rotated) {
      if (width === 1) {
        width = DEFAULT_BAR_TRACKER_SIZE;
        x -= CORRECTING_BAR_TRACKER_VALUE;
      }
    } else if (height === 1) {
      height = DEFAULT_BAR_TRACKER_SIZE;
      y -= CORRECTING_BAR_TRACKER_VALUE;
    }

    return {
      x,
      y,
      width,
      height,
    };
  },

  getGraphicSettings(this: DrawnPoint): BBox {
    const { graphic } = this;
    return {
      x: graphic.attr('x'),
      y: graphic.attr('y'),
      height: graphic.attr('height'),
      width: graphic.attr('width'),
    };
  },

  _getEdgeTooltipParams(this: ChartPoint): TooltipParams {
    const isPositive = this.value >= 0;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let xCoord;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let yCoord;
    const invertedBusinessRange = this._getValTranslator().getBusinessRange().invert;
    const {
      x, y, width, height,
    } = this;

    if (this._options.rotated) {
      yCoord = y + height / 2;
      if (invertedBusinessRange) {
        xCoord = isPositive ? x : x + width;
      } else {
        xCoord = isPositive ? x + width : x;
      }
    } else {
      xCoord = x + width / 2;
      if (invertedBusinessRange) {
        yCoord = isPositive ? y + height : y;
      } else {
        yCoord = isPositive ? y : y + height;
      }
    }

    return { x: xCoord, y: yCoord, offset: 0 };
  },

  getTooltipParams(this: ChartPoint, location?: string): TooltipParams {
    if (location === 'edge') {
      return this._getEdgeTooltipParams();
    }
    const center: TooltipParams = this.getCenterCoord();
    center.offset = 0;
    return center;
  },

  getCenterCoord(this: ChartPoint): Coords {
    const {
      width, height, x, y,
    } = this;

    return { x: x + width / 2, y: y + height / 2 };
  },

  _truncateCoord(coord: number | null, bounds: number[]): number | null {
    if (coord === null) {
      return coord;
    }
    if (coord < bounds[0]) {
      return bounds[0];
    }
    if (coord > bounds[1]) {
      return bounds[1];
    }
    return coord;
  },

  _getErrorBarBaseEdgeLength(this: ChartPoint): number {
    return this._options.rotated ? this.height : this.width;
  },

  _translateErrorBars(this: ChartPoint, argVisibleArea: number[]): void {
    symbolPoint._translateErrorBars.call(this);
    if (
      this._errorBarPos !== undefined
      && (this._errorBarPos < argVisibleArea[0] || this._errorBarPos > argVisibleArea[1])
    ) {
      this._errorBarPos = undefined;
    }
  },

  // TODO check & rework
  _translate(this: ChartPoint): void {
    const { rotated } = this._options;
    const valAxis = rotated ? 'x' : 'y';
    const argAxis = rotated ? 'y' : 'x';
    const valIntervalName = rotated ? 'width' : 'height';
    const argIntervalName = rotated ? 'height' : 'width';
    const argTranslator = this._getArgTranslator();
    const valTranslator = this._getValTranslator();
    const argVisibleArea = this.series.getArgumentAxis().getVisibleArea();
    const valVisibleArea = this.series.getValueAxis().getVisibleArea();
    let arg = argTranslator.translate(this.argument);
    let val = valTranslator.translate(this.value, 1);
    let minVal = valTranslator.translate(this.minValue, -1);

    arg = arg === null ? arg : arg + (this[`${argAxis}Correction`] || 0);
    this[argAxis] = arg;
    this[`v${valAxis}`] = val;
    this[`v${argAxis}`] = arg + this[argIntervalName] / 2;

    this._cacheVisibility(arg, val, minVal, rotated);

    val = this._truncateCoord(val, valVisibleArea);
    minVal = this._truncateCoord(minVal, valVisibleArea);

    this[valIntervalName] = Math.abs(val - minVal);

    val = val < minVal ? val : minVal;

    this[valAxis] = val === null ? val : val + (this[`${valAxis}Correction`] || 0);
    this[`min${valAxis.toUpperCase()}`] = minVal === null ? minVal : minVal + (this[`${valAxis}Correction`] || 0);
    this[`default${valAxis.toUpperCase()}`] = valTranslator.translate(CANVAS_POSITION_DEFAULT);
    this._translateErrorBars(argVisibleArea);

    if (this.inVisibleArea && this[argAxis] !== null) {
      const [minArg, maxArg] = argVisibleArea;
      if (this[argAxis] < minArg) {
        this[argIntervalName] -= minArg - this[argAxis];
        this[argAxis] = minArg;
      }

      if (this[argAxis] + this[argIntervalName] > maxArg) {
        this[argIntervalName] = maxArg - this[argAxis];
      }
    }
  },

  _updateMarker(
    this: BarPoint & { graphic: PointGraphic },
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
  ): void {
    this.graphic.smartAttr(extend({}, style, !animationEnabled ? this.getMarkerCoords() : {}));
  },

  getMarkerCoords(this: ChartPoint): BBox {
    let { x } = this;
    const { y } = this;
    let { width, height } = this;
    const argAxis = this.series.getArgumentAxis();
    const { rotated } = this._options;

    if (argAxis.getAxisPosition) {
      const axisOptions = argAxis.getOptions();
      const edgeOffset = Math.round(axisOptions.width / 2);
      const argAxisPosition = argAxis.getAxisPosition();
      if (axisOptions.visible) {
        if (!rotated) {
          height
            -= this.minY === this.defaultY && this.minY === argAxisPosition - argAxis.getAxisShift()
              ? edgeOffset
              : 0;
          height = height < 0 ? 0 : height;
        } else {
          const isStartFromAxis = this.minX === this.defaultX
            && this.minX === argAxisPosition - argAxis.getAxisShift();
          x += isStartFromAxis ? edgeOffset : 0;
          width -= isStartFromAxis ? edgeOffset : 0;
          width = width < 0 ? 0 : width;
        }
      }
    }

    return {
      x, y, width, height,
    };
  },

  coordsIn(this: ChartPoint, x: number, y: number): boolean {
    return x >= this.x && x <= this.x + this.width && y >= this.y && y <= this.y + this.height;
  },
});
