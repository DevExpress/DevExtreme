/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop as _noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import constants from '@ts/viz/axes/axes_constants';
import { calculateCanvasMargins, measureLabels } from '@ts/viz/axes/axes_utils';
import type { AxisCanvas, AxisInstance } from '@ts/viz/axes/base_axis';
import type { LabeledStrip } from '@ts/viz/axes/strip';
import type { Tick, TickCoords } from '@ts/viz/axes/tick';
import { tick as createTick } from '@ts/viz/axes/tick';
import xyAxes from '@ts/viz/axes/xy_axes';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type {
  BBox, Bounds, Canvas, Coords, Size,
} from '@ts/viz/core/types';
import {
  convertPolarToXY, convertXYToPolar,
  getCosAndSin, getDistance,
  getVizRangeObject, map as _map, normalizeAngle,
} from '@ts/viz/core/utils';
import type { Translator2DOptions } from '@ts/viz/translators/translator2d';

type PolarCoords = Required<TickCoords>;

type PolarTick = Tick & { coords: PolarCoords; labelCoords: PolarCoords };

interface ArcAttributes extends Coords {
  innerRadius: number;
  outerRadius: number;
}

interface SectorAttributes extends ArcAttributes {
  startAngle: number;
  endAngle: number;
}

interface CircleAttributes {
  cx: number | null;
  cy: number | null;
  r: number | null;
}

type GridLineDrawer = (tick: PolarTick, gridStyle: SvgAttributes) => SvgElementInstance;

export type PolarAxis = AxisInstance & {
  _options: { startAngle: number; endAngle: number };
  _canvas: Required<Canvas>;
  _center: Coords;
  _radius: number;
  _spiderTicks: ThemeValue[];
  renderer?: ThemeValue;
  _getGridPoints: () => SvgAttributes;
  _getGridPointsByRadius: (radius: number) => { points: Coords[] | null };
  _getSpiderCategoryOption: () => ThemeValue;
  _updateCenter: (canvas: Canvas) => void;
  _updateRadius: (canvas: Canvas) => void;
  getAngles: () => number[];
  getCenter: () => Coords;
  getRadius: () => number;
  getTranslatedAngle: (angle: number) => number;
};

const {
  PI, abs, atan, round,
} = Math;

const xyAxesLinear = xyAxes.linear;

const HALF_PI_ANGLE = 90;

function getPolarQuarter(angle: number): number | undefined {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let quarter: number | undefined;

  const normalizedAngle = normalizeAngle(angle);

  if (
    (normalizedAngle >= 315 && normalizedAngle <= 360)
    || (normalizedAngle < 45 && normalizedAngle >= 0)
  ) {
    quarter = 1;
  } else if (normalizedAngle >= 45 && normalizedAngle < 135) {
    quarter = 2;
  } else if (normalizedAngle >= 135 && normalizedAngle < 225) {
    quarter = 3;
  } else if (normalizedAngle >= 225 && normalizedAngle < 315) {
    quarter = 4;
  }

  return quarter;
}

const circularAxes = {
  _calculateValueMargins(
    this: PolarAxis,
    ticks?: ThemeValue[],
  ): { minValue: ThemeValue; maxValue: ThemeValue } {
    let { minVisible, maxVisible } = this._getViewportRange();
    if (ticks && ticks.length > 1) {
      minVisible = minVisible < ticks[0].value ? minVisible : ticks[0].value;
      maxVisible = minVisible > ticks[ticks.length - 1].value
        ? maxVisible
        : ticks[ticks.length - 1].value;
    }

    return {
      minValue: minVisible,
      maxValue: maxVisible,
    };
  },

  applyMargins(this: PolarAxis): void {
    const margins = this._calculateValueMargins(this._majorTicks);

    const br = this._translator.getBusinessRange();
    br.addRange({
      minVisible: margins.minValue,
      maxVisible: margins.maxValue,
      interval: this._calculateRangeInterval(br.interval),
    });
    this._translator.updateBusinessRange(br);
  },

  _getTranslatorOptions(this: PolarAxis): Translator2DOptions {
    return {
      isHorizontal: true,
      conversionValue: true,
      addSpiderCategory: this._getSpiderCategoryOption(),
      stick: this._getStick(),
    };
  },

  getCenter(this: PolarAxis): Coords {
    return this._center;
  },

  getRadius(this: PolarAxis): number {
    return this._radius;
  },

  getAngles(this: PolarAxis): number[] {
    const options = this._options;
    return [options.startAngle, options.endAngle];
  },

  _updateRadius(this: PolarAxis, canvas: Canvas): void {
    const rad = Math.min(
      canvas.width - canvas.left - canvas.right,
      canvas.height - canvas.top - canvas.bottom,
    ) / 2;
    this._radius = rad < 0 ? 0 : rad;
  },

  _updateCenter(this: PolarAxis, canvas: Canvas): void {
    this._center = {
      x: canvas.left + (canvas.width - canvas.right - canvas.left) / 2,
      y: canvas.top + (canvas.height - canvas.top - canvas.bottom) / 2,
    };
  },

  _processCanvas(this: PolarAxis, canvas: Canvas): Pick<Canvas, 'left' | 'right' | 'width'> {
    this._updateRadius(canvas);
    this._updateCenter(canvas);

    return { left: 0, right: 0, width: this._getScreenDelta() };
  },

  _createAxisElement(this: PolarAxis): SvgElementInstance {
    return this._renderer.circle();
  },

  _updateAxisElementPosition(this: PolarAxis): void {
    const center = this.getCenter();
    this._axisElement.attr({ cx: center.x, cy: center.y, r: this.getRadius() });
  },

  _boundaryTicksVisibility: {
    min: true,
  },

  _getSpiderCategoryOption(this: PolarAxis): ThemeValue { // TODO rename spider
    return this._options.firstPointOnStartAngle;
  },

  _validateOptions(this: PolarAxis, options: ThemeValue): void {
    let { originValue } = options;
    const wholeRange: { startValue?: ThemeValue; endValue?: ThemeValue } = {};
    options.wholeRange = wholeRange;
    const { period } = options;

    if (isDefined(originValue)) {
      originValue = this.validateUnit(originValue);
    }

    if (period > 0 && options.argumentType === constants.numeric) {
      originValue = originValue || 0;
      wholeRange.endValue = originValue + period;
      this._viewport = getVizRangeObject([originValue, wholeRange.endValue]);
    }

    if (isDefined(originValue)) {
      wholeRange.startValue = originValue;
    }
  },

  getMargins(this: PolarAxis): Bounds {
    const tickOptions = this._options.tick;
    const tickOuterLength = Math.max(
      tickOptions.visible ? tickOptions.length / 2 + tickOptions.shift : 0,
      0,
    );
    const radius = this.getRadius();
    const { x, y } = this._center;
    const labelBoxes = this._majorTicks
      .map((t): ThemeValue => t.label && t.label.getBBox())
      .filter((b) => b);

    const canvas = extend({}, this._canvas, {
      left: x - radius,
      top: y - radius,
      right: this._canvas.width - (x + radius),
      bottom: this._canvas.height - (y + radius),
    });

    const margins = calculateCanvasMargins(labelBoxes, canvas);
    (Object.keys(margins) as (keyof Bounds)[]).forEach(
      (k) => {
        margins[k] = margins[k] < tickOuterLength ? tickOuterLength : margins[k];
      },
    );

    return margins;
  },

  _updateLabelsPosition(this: PolarAxis): void {
    measureLabels(this._majorTicks);
    this._adjustLabelsCoord(0, 0, true);

    this._checkBoundedLabelsOverlapping(
      this._majorTicks,
      this._majorTicks.map((t): ThemeValue => t.labelBBox),
    );
  },

  _setVisualRange: _noop,

  applyVisualRangeSetter: _noop,

  _getStick(this: PolarAxis): boolean {
    return this._options.firstPointOnStartAngle
      || (this._options.type !== constants.discrete);
  },

  _getTranslatedCoord(this: PolarAxis, value: ThemeValue, offset?: number): number {
    return this._translator.translate(value, offset) - HALF_PI_ANGLE;
  },

  _getCanvasStartEnd(): { start: number; end: number } {
    return {
      start: 0 - HALF_PI_ANGLE,
      end: 360 - HALF_PI_ANGLE,
    };
  },

  _getStripGraphicAttributes(
    this: PolarAxis,
    fromAngle: number,
    toAngle: number,
  ): SectorAttributes {
    const center = this.getCenter();
    const angle = this.getAngles()[0];
    const r = this.getRadius();

    return {
      x: center.x,
      y: center.y,
      innerRadius: 0,
      outerRadius: r,
      startAngle: -toAngle - angle,
      endAngle: -fromAngle - angle,
    };
  },

  _createStrip(this: PolarAxis, coords: SectorAttributes): SvgElementInstance {
    return this._renderer.arc(
      coords.x,
      coords.y,
      coords.innerRadius,
      coords.outerRadius,
      coords.startAngle,
      coords.endAngle,
    );
  },

  _getStripLabelCoords(
    this: PolarAxis,
    from: number,
    to: number,
  ): { x: number; y: number; align: string } {
    const coords = this._getStripGraphicAttributes(from, to);
    const angle = coords.startAngle + (coords.endAngle - coords.startAngle) / 2;
    const cosSin = getCosAndSin(angle);
    const halfRad = this.getRadius() / 2;
    const center = this.getCenter();
    const x = round(center.x + halfRad * cosSin.cos);
    const y = round(center.y - halfRad * cosSin.sin);

    return { x, y, align: constants.center };
  },

  _getConstantLineGraphicAttributes(this: PolarAxis): { points: number[] } {
    const center = this.getCenter();
    const r = this.getRadius();

    return {
      points: [center.x, center.y, center.x + r, center.y],
    };
  },

  _createConstantLine(this: PolarAxis, value: number, attr: SvgAttributes): SvgElementInstance {
    return this._createPathElement(this._getConstantLineGraphicAttributes(value).points, attr);
  },

  _rotateConstantLine(this: PolarAxis, line: SvgElementInstance, value: number): void {
    const { x, y } = this.getCenter();
    line.rotate(value + this.getAngles()[0], x, y);
  },

  _getConstantLineLabelsCoords(this: PolarAxis, value: number): Coords {
    const cosSin = getCosAndSin(-value - this.getAngles()[0]);
    const halfRad = this.getRadius() / 2;
    const center = this.getCenter();
    const x = round(center.x + halfRad * cosSin.cos);
    const y = round(center.y - halfRad * cosSin.sin);

    return { x, y };
  },

  _checkAlignmentConstantLineLabels: _noop,

  _adjustDivisionFactor(this: PolarAxis, val: number): number {
    return (val * 180) / (this.getRadius() * PI);
  },

  _getScreenDelta(this: PolarAxis): number {
    const angles = this.getAngles();
    return abs(angles[0] - angles[1]);
  },

  _getTickMarkPoints(
    this: PolarAxis,
    coords: Coords,
    length: number,
    { shift = 0 }: { shift?: number },
  ): number[] {
    const center = this.getCenter();
    const corrections = {
      inside: -1,
      center: -0.5,
      outside: 0,
    };
    const radiusWithTicks: number = this.getRadius() + length * corrections[this._options.tickOrientation || 'center'];
    return [
      center.x + radiusWithTicks + shift,
      center.y,
      center.x + radiusWithTicks + length + shift,
      center.y,
    ];
  },

  _getLabelAdjustedCoord(
    this: PolarAxis,
    tick: PolarTick,
    _offset?: number,
    _maxWidth?: number,
    checkCanvas?: boolean,
  ): Coords {
    const { labelCoords } = tick;
    const labelY = labelCoords.y;
    const labelAngle = labelCoords.angle;
    const cosSin = getCosAndSin(labelAngle);
    const { cos, sin } = cosSin;
    const box = tick.labelBBox;
    const halfWidth = box.width / 2;
    const halfHeight = box.height / 2;
    const indentFromAxis = this._options.label.indentFromAxis || 0;
    const x = labelCoords.x + indentFromAxis * cos;
    const y = labelY + (labelY - box.y - halfHeight) + indentFromAxis * sin;

    let shiftX = 0;
    let shiftY = 0;

    switch (getPolarQuarter(labelAngle)) {
      case 1:
        shiftX = halfWidth;
        shiftY = halfHeight * sin;
        break;
      case 2:
        shiftX = halfWidth * cos;
        shiftY = halfHeight;
        break;
      case 3:
        shiftX = -halfWidth;
        shiftY = halfHeight * sin;
        break;
      case 4:
        shiftX = halfWidth * cos;
        shiftY = -halfHeight;
        break;
      default:
        break;
    }

    if (checkCanvas) {
      const canvas = this._canvas;
      const boxShiftX = (x - labelCoords.x) + shiftX;
      const boxShiftY = (y - labelCoords.y) + shiftY;

      if (box.x + boxShiftX < canvas.originalLeft) {
        shiftX -= box.x + boxShiftX - canvas.originalLeft;
      }

      if (box.x + box.width + boxShiftX > canvas.width - canvas.originalRight) {
        shiftX -= box.x + box.width + boxShiftX - (canvas.width - canvas.originalRight);
      }

      if (box.y + boxShiftY < canvas.originalTop) {
        shiftY -= box.y + boxShiftY - canvas.originalTop;
      }

      if (box.y + box.height + boxShiftY > canvas.height - canvas.originalBottom) {
        shiftY -= box.y + box.height + boxShiftY - (canvas.height - canvas.originalBottom);
      }
    }

    return {
      x: x + shiftX,
      y: y + shiftY,
    };
  },

  _getGridLineDrawer(this: PolarAxis): GridLineDrawer {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;

    return function (tick: PolarTick, gridStyle: SvgAttributes): SvgElementInstance {
      const center = that.getCenter();

      return that._createPathElement(that._getGridPoints().points, gridStyle)
        .rotate(tick.coords.angle, center.x, center.y);
    };
  },

  _getGridPoints(this: PolarAxis): { points: number[] } {
    const r = this.getRadius();
    const center = this.getCenter();

    return {
      points: [center.x, center.y, center.x + r, center.y],
    };
  },

  _getTranslatedValue(this: PolarAxis, value: ThemeValue, offset: number): PolarCoords {
    const startAngle = this.getAngles()[0];
    const angle = this._translator.translate(value, -offset);
    const coords = convertPolarToXY(this.getCenter(), startAngle, angle, this.getRadius());

    return { x: coords.x, y: coords.y, angle: this.getTranslatedAngle(angle) };
  },

  _getAdjustedStripLabelCoords(strip: LabeledStrip): { translateY: number } {
    const box = strip.labelBBox;

    return {
      translateY: strip.label.attr('y') - box.y - box.height / 2,
    };
  },

  coordsIn(this: PolarAxis, x: number, y: number): boolean {
    return convertXYToPolar(this.getCenter(), x, y).r > this.getRadius();
  },

  _rotateTick(this: PolarAxis, element: SvgElementInstance, coords: PolarCoords): void {
    const center = this.getCenter();
    element.rotate(coords.angle, center.x, center.y);
  },

  _validateOverlappingMode(mode: string): string {
    return constants.validateOverlappingMode(mode);
  },

  _validateDisplayMode(): string {
    return 'standard';
  },

  _getStep(this: PolarAxis, boxes: BBox[]): number {
    const radius: number = this.getRadius() + (this._options.label.indentFromAxis || 0);
    const maxLabelBox = boxes.reduce((prevValue: Size, box) => {
      const curValue = prevValue;
      if (prevValue.width < box.width) {
        curValue.width = box.width;
      }
      if (prevValue.height < box.height) {
        curValue.height = box.height;
      }
      return curValue;
    }, { width: 0, height: 0 });
    const angle1 = abs(
      (2 * atan(maxLabelBox.height / (2 * radius - maxLabelBox.width)) * 180) / PI,
    );
    const angle2 = abs(
      (2 * atan(maxLabelBox.width / (2 * radius - maxLabelBox.height)) * 180) / PI,
    );

    return constants.getTicksCountInRange(this._majorTicks, 'angle', Math.max(angle1, angle2));
  },

  _checkBoundedLabelsOverlapping(
    this: PolarAxis,
    majorTicks: Tick[],
    boxes: BBox[],
    mode?: string,
  ): void {
    const labelOpt = this._options.label;
    const overlappingMode = mode || this._validateOverlappingMode(labelOpt.overlappingBehavior);
    if (overlappingMode !== 'hide') {
      return;
    }
    const lastVisibleLabelIndex = majorTicks.reduce(
      (lastIndex: number | null, tick, index) => (
        tick.label ? index : lastIndex
      ),
      null,
    );

    if (!lastVisibleLabelIndex) {
      return;
    }

    if (
      constants.areLabelsOverlap(
        boxes[0],
        boxes[lastVisibleLabelIndex],
        labelOpt.minSpacing,
        constants.center,
      )
    ) {
      if (labelOpt.hideFirstOrLast === 'first') {
        majorTicks[0].removeLabel();
      } else {
        majorTicks[lastVisibleLabelIndex].removeLabel();
      }
    }
  },

  shift(this: PolarAxis, margins: Bounds): void {
    this._axisGroup.attr({ translateX: margins.right, translateY: margins.bottom });
    this._axisElementsGroup.attr({ translateX: margins.right, translateY: margins.bottom });
  },

  getTranslatedAngle(this: PolarAxis, angle: number): number {
    const startAngle = this.getAngles()[0];
    return angle + startAngle - HALF_PI_ANGLE;
  },
};

export const circular = circularAxes;

export const circularSpider = extend({}, circularAxes, {
  _createAxisElement(this: PolarAxis): SvgElementInstance {
    return this._renderer.path([], 'area');
  },

  _updateAxisElementPosition(this: PolarAxis): void {
    this._axisElement.attr({
      points: _map(this.getSpiderTicks(), (tick) => ({ x: tick.coords.x, y: tick.coords.y })),
    });
  },

  _getStick(): boolean {
    return true;
  },

  _getSpiderCategoryOption(): boolean {
    return true;
  },

  getSpiderTicks(this: PolarAxis): ThemeValue[] {
    const ticks = this.getFullTicks();

    this._spiderTicks = ticks.map(createTick(
      this,
      this.renderer,
      {},
      {},
      this._getSkippedCategory(ticks),
      true,
    ));

    this._spiderTicks.forEach((tick) => { tick.initCoords(); });

    return this._spiderTicks;
  },

  _getStripGraphicAttributes(
    this: PolarAxis,
    fromAngle: number,
    toAngle: number,
  ): { points: number[] } {
    const center = this.getCenter();
    const spiderTicks = this.getSpiderTicks();
    // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
    let firstTick;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let lastTick;
    const points: number[] = [];
    let i = 0;
    const len = spiderTicks.length;

    while (i < len) {
      const currentTick = spiderTicks[i].coords;
      if (currentTick.angle >= fromAngle && currentTick.angle <= toAngle) {
        if (!firstTick) {
          firstTick = (spiderTicks[i - 1] || spiderTicks[spiderTicks.length - 1]).coords;
          points.push((currentTick.x + firstTick.x) / 2, (currentTick.y + firstTick.y) / 2);
        }
        points.push(currentTick.x, currentTick.y);
        const nextTick = (spiderTicks[i + 1] || spiderTicks[0]).coords;
        lastTick = { x: (currentTick.x + nextTick.x) / 2, y: (currentTick.y + nextTick.y) / 2 };
      }
      i += 1;
    }
    points.push(lastTick.x, lastTick.y);
    points.push(center.x, center.y);

    return {
      points,
    };
  },

  _createStrip(this: PolarAxis, { points }: { points: number[] }): SvgElementInstance {
    return this._renderer.path(points, 'area');
  },

  _getTranslatedCoord(this: PolarAxis, value: ThemeValue, offset?: number): number {
    return this._translator.translate(value, offset) - HALF_PI_ANGLE;
  },

  _setTickOffset(this: PolarAxis): void {
    this._tickOffset = 0;
  },
});

export const linear = {
  _resetMargins(this: PolarAxis): void {
    this._reinitTranslator(this._getViewportRange());
  },
  _getStick: xyAxesLinear._getStick,
  _getSpiderCategoryOption: _noop,

  _getTranslatorOptions(this: PolarAxis): Translator2DOptions {
    return {
      isHorizontal: true,
      stick: this._getStick(),
    };
  },

  getRadius: circularAxes.getRadius,
  getCenter: circularAxes.getCenter,
  getAngles: circularAxes.getAngles,
  _updateRadius: circularAxes._updateRadius,
  _updateCenter: circularAxes._updateCenter,

  _processCanvas(this: PolarAxis, canvas: AxisCanvas): Partial<AxisCanvas> {
    this._updateRadius(canvas);
    this._updateCenter(canvas);

    return {
      left: 0,
      right: 0,
      startPadding: canvas.startPadding,
      endPadding: canvas.endPadding,
      width: this.getRadius(),
    };
  },

  _createAxisElement: xyAxesLinear._createAxisElement,

  _updateAxisElementPosition(this: PolarAxis): void {
    const centerCoord = this.getCenter();

    this._axisElement.attr({
      points: [centerCoord.x, centerCoord.y, centerCoord.x + this.getRadius(), centerCoord.y],
    }).rotate(this.getAngles()[0] - HALF_PI_ANGLE, centerCoord.x, centerCoord.y);
  },

  _getScreenDelta(this: PolarAxis): number {
    return this.getRadius();
  },

  _getTickMarkPoints(coords: Coords, length: number): number[] {
    return [
      coords.x - length / 2,
      coords.y,
      coords.x + length / 2,
      coords.y,
    ];
  },

  _getLabelAdjustedCoord(this: PolarAxis, tick: PolarTick): Coords {
    const { labelCoords } = tick;
    const labelY = labelCoords.y;
    const cosSin = getCosAndSin(labelCoords.angle);
    const indentFromAxis = this._options.label.indentFromAxis || 0;
    const box = tick.labelBBox;
    const x = labelCoords.x
      - abs(indentFromAxis * cosSin.sin)
      + abs((box.width / 2) * cosSin.cos)
      - box.width / 2;
    const y = labelY
      + (labelY - box.y)
      - abs((box.height / 2) * cosSin.sin)
      + abs(indentFromAxis * cosSin.cos);

    return { x, y };
  },

  _getGridLineDrawer(this: PolarAxis): GridLineDrawer {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;

    return function (tick: PolarTick, gridStyle: SvgAttributes): SvgElementInstance {
      const grid = that._getGridPoints(tick.coords);

      return that._renderer.circle(grid.cx, grid.cy, grid.r)
        .attr(gridStyle)
        .sharp();
    };
  },

  _getGridPoints(this: PolarAxis, coords: Coords): CircleAttributes {
    const pos = this.getCenter();
    const radius = getDistance(pos.x, pos.y, coords.x, coords.y);
    if (radius > this.getRadius()) {
      return { cx: null, cy: null, r: null };
    }

    return {
      cx: pos.x,
      cy: pos.y,
      r: radius,
    };
  },

  _getTranslatedValue(this: PolarAxis, value: ThemeValue, offset?: number): PolarCoords {
    const startAngle = this.getAngles()[0];
    const xy = convertPolarToXY(
      this.getCenter(),
      startAngle,
      0,
      this._translator.translate(value, offset),
    );
    return { x: xy.x, y: xy.y, angle: startAngle - HALF_PI_ANGLE };
  },

  _getTranslatedCoord(this: PolarAxis, value: ThemeValue, offset?: number): number | null {
    return this._translator.translate(value, offset) as number | null;
  },

  _getCanvasStartEnd(this: PolarAxis): { start: number; end: number } {
    const { invert } = this.getTranslator().getBusinessRange();
    const coords = [0, this.getRadius()];

    if (invert) {
      coords.reverse();
    }

    return {
      start: coords[0],
      end: coords[1],
    };
  },

  _getStripGraphicAttributes(this: PolarAxis, fromPoint: number, toPoint: number): ArcAttributes {
    const center = this.getCenter();

    return {
      x: center.x,
      y: center.y,
      innerRadius: fromPoint,
      outerRadius: toPoint,
    };
  },

  _createStrip(this: PolarAxis, attrs: ArcAttributes): SvgElementInstance {
    return this._renderer.arc(attrs.x, attrs.y, attrs.innerRadius, attrs.outerRadius, 0, 360);
  },

  _getAdjustedStripLabelCoords: circularAxes._getAdjustedStripLabelCoords,

  _getStripLabelCoords(
    this: PolarAxis,
    from: number,
    to: number,
  ): { x: number; y: number; align: string } {
    const labelPos = from + (to - from) / 2;
    const center = this.getCenter();
    const y = round(center.y - labelPos);

    return { x: center.x, y, align: constants.center };
  },

  _getConstantLineGraphicAttributes(this: PolarAxis, value: number): CircleAttributes {
    const center = this.getCenter();

    return {
      cx: center.x,
      cy: center.y,
      r: value,
    };
  },

  _createConstantLine(this: PolarAxis, value: number, attr: SvgAttributes): SvgElementInstance {
    const attrs = this._getConstantLineGraphicAttributes(value);

    return this._renderer.circle(attrs.cx, attrs.cy, attrs.r).attr(attr).sharp();
  },

  _getConstantLineLabelsCoords(this: PolarAxis, value: number): Coords {
    const center = this.getCenter();
    const y = round(center.y - value);

    return { x: center.x, y };
  },

  _checkAlignmentConstantLineLabels: _noop,

  _rotateTick(element: SvgElementInstance, coords: PolarCoords, isGridLine?: boolean): void {
    if (!isGridLine) {
      element.rotate(coords.angle + HALF_PI_ANGLE, coords.x, coords.y);
    }
  },

  _validateOverlappingMode: circularAxes._validateOverlappingMode,

  _validateDisplayMode: circularAxes._validateDisplayMode,

  _getStep(this: PolarAxis, boxes: BBox[]): number {
    const quarter = getPolarQuarter(this.getAngles()[0]);
    const spacing: number = this._options.label.minSpacing;
    const func = quarter === 2 || quarter === 4
      ? function (box: BBox): number {
        return box.width + spacing;
      }
      : function (box: BBox): number {
        return box.height;
      };
    const maxLabelLength = boxes.reduce((prevValue, box) => Math.max(prevValue, func(box)), 0);

    return constants.getTicksCountInRange(this._majorTicks, quarter === 2 || quarter === 4 ? 'x' : 'y', maxLabelLength);
  },
};

export const linearSpider = extend({}, linear, {
  _createPathElement(this: PolarAxis, points: ThemeValue, attr: SvgAttributes): SvgElementInstance {
    return this._renderer.path(points, 'area').attr(attr).sharp();
  },

  setSpiderTicks(this: PolarAxis, ticks: ThemeValue[]): void {
    this._spiderTicks = ticks;
  },

  _getGridLineDrawer(this: PolarAxis): GridLineDrawer {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;

    return function (tick: PolarTick, gridStyle: SvgAttributes): SvgElementInstance {
      return that._createPathElement(that._getGridPoints(tick.coords).points, gridStyle);
    };
  },

  _getGridPoints(this: PolarAxis, coords: Coords): { points: Coords[] | null } {
    const pos = this.getCenter();
    const radius = getDistance(pos.x, pos.y, coords.x, coords.y);

    return this._getGridPointsByRadius(radius);
  },

  _getGridPointsByRadius(this: PolarAxis, radius: number): { points: Coords[] | null } {
    const pos = this.getCenter();
    if (radius > this.getRadius()) {
      return { points: null };
    }

    return {
      points: _map(this._spiderTicks, (tick) => {
        const cosSin = getCosAndSin(tick.coords.angle);
        return { x: round(pos.x + radius * cosSin.cos), y: round(pos.y + radius * cosSin.sin) };
      }),
    };
  },

  _getStripGraphicAttributes(
    this: PolarAxis,
    fromPoint: number,
    toPoint: number,
  ): { points: ThemeValue[] } {
    const innerPoints = this._getGridPointsByRadius(toPoint).points;
    const outerPoints = this._getGridPointsByRadius(fromPoint).points;

    return {
      points: [outerPoints, (innerPoints as Coords[]).reverse()],
    };
  },

  _createStrip: circularSpider._createStrip,

  _getConstantLineGraphicAttributes(this: PolarAxis, value: number): { points: Coords[] | null } {
    return this._getGridPointsByRadius(value);
  },

  _createConstantLine(this: PolarAxis, value: number, attr: SvgAttributes): SvgElementInstance {
    return this._createPathElement(this._getConstantLineGraphicAttributes(value).points, attr);
  },
});
