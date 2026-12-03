/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { TimeInterval } from '@js/common/charts';
import formatHelper from '@ts/core/format_helper';
import { noop } from '@ts/core/utils/common';
import type { DatesDifferences } from '@ts/core/utils/date';
import { dateUtils } from '@ts/core/utils/date';
import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import constants from '@ts/viz/axes/axes_constants';
import type {
  AxisInstance, AxisLabelOptions, AxisOptions, AxisTickOptions, ConstantLineGroups,
} from '@ts/viz/axes/base_axis';
import type { ConstantLine } from '@ts/viz/axes/constant_line';
import { generateDateBreaks } from '@ts/viz/axes/datetime_breaks';
import type { LabeledStrip } from '@ts/viz/axes/strip';
import type { Tick } from '@ts/viz/axes/tick';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance, TextSvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type {
  BBox, Bounds, Canvas, Coords, Size,
} from '@ts/viz/core/types';
import { getCosAndSin, getLog, patchFontOptions } from '@ts/viz/core/utils';
import type { ChartSeries } from '@ts/viz/series/base_series';
import type { RangeInstance } from '@ts/viz/translators/range';
import { Range } from '@ts/viz/translators/range';

export interface AxisBreak {
  from: ThemeValue;
  to: ThemeValue;
  gapSize?: ThemeValue;
}

export interface VisibleAxisBreak extends AxisBreak {
  cumulativeWidth: number;
}

interface PointsRange {
  start: number;
  end: number;
  length: number;
}

interface BreakOptions {
  color: string;
  borderColor: string;
  isHorizontal: boolean;
  isWaved: boolean;
}

interface DateMarkerSettings {
  [key: string]: ThemeValue;
  width: number;
  textLeftIndent: number;
  textTopIndent: number;
  topIndent: number;
  separatorHeight: number;
}

interface DateMarkerOptions {
  x: number | null;
  y: number;
  labelOptions: ThemeValue;
  withoutStick?: boolean;
}

export interface DateMarker {
  date: Date;
  x: number;
  y: number;
  cropped?: boolean;
  label: TextSvgElementInstance | null;
  line?: SvgElementInstance | null;
  labelBBox: BBox;
  title?: string;
  hidden?: boolean;
  getContentContainer: () => TextSvgElementInstance | null;
  getEnd: () => number;
  setTitle: () => void;
  hideLabel: () => void;
  hide: () => void;
}

type LineDrawer = (offset: number, attr: SvgAttributes) => void;

export type XYAxis = AxisInstance & {
  _breaksElements?: SvgElementInstance[] | null;
  _customBoundaryPosition?: ThemeValue;
  _markerLabelOptions?: ThemeValue;
  _markerTrackers: SvgElementInstance[];
  _wrapped?: boolean;
  _checkMarkersPosition: (
    invert: boolean | undefined,
    dateMarker: DateMarker,
    prevDateMarker?: DateMarker,
  ) => boolean;
  _createBreakClipRect: (from: number, to: number) => string | undefined;
  _createBreaksGroup: (clipFrom: number, clipTo: number) => SvgElementInstance;
  _detectElementsOverlapping: (
    element1?: SvgElementInstance | null,
    element2?: SvgElementInstance | null,
  ) => boolean;
  _drawBreak: (
    translatedEnd: number,
    positionFrom: number,
    positionTo: number,
    width: number,
    options: BreakOptions,
    group: SvgElementInstance,
  ) => void;
  _drawConstantLinesForEstimating: (constantLines: ThemeValue[]) => SvgElementInstance;
  _drawDateMarker: (
    date: Date,
    options: DateMarkerOptions,
    range: RangeInstance,
  ) => DateMarker | undefined;
  _drawTitleText: (
    group: SvgElementInstance,
    coords?: Coords,
  ) => TextSvgElementInstance | undefined;
  _estimateLabelHeight: (bBox: BBox, labelOptions: AxisLabelOptions) => number;
  _getLabelFormatOptions: (formatString: ThemeValue) => ThemeValue;
  _getTitleCoords: () => Coords;
  _initializeMarkersTrackers: (offset: number) => void;
  _shiftThroughAxisOverlappedTick: (tick: Tick) => void;
  _shiftThroughOrthogonalAxisOverlappedTick: (
    label: SvgElementInstance,
    orthogonalAxis: XYAxis,
  ) => void;
  adjust: () => void;
  customPositionEqualsToPredefined: () => boolean;
  customPositionIsBoundary: () => boolean;
  estimateMargins: (canvas: Canvas) => Bounds;
  getAxisPosition: () => number;
  getCustomPosition: (position?: ThemeValue) => number;
  hasNonBoundaryPosition: () => boolean;
  hasWrap: () => boolean | undefined;
  resolveOverlappingForCustomPositioning: (oppositeAxes: XYAxis[]) => void;
  getPredefinedPosition: (position: string) => number;
  getResolvedPositionOption: () => ThemeValue;
  getTickStartPositionShift: (length: number) => number;
  positionIsBoundary: (position: string) => boolean;
};

const { getNextDateUnit, correctDateWithUnitBeginning } = dateUtils;
const TOP = constants.top;
const BOTTOM = constants.bottom;
const LEFT = constants.left;
const RIGHT = constants.right;
const CENTER = constants.center;
const SCALE_BREAK_OFFSET = 3;
const RANGE_RATIO = 0.3;
const WAVED_LINE_CENTER = 2;
const WAVED_LINE_TOP = 0;
const WAVED_LINE_BOTTOM = 4;
const WAVED_LINE_LENGTH = 24;

const TICKS_CORRECTIONS = {
  left: -1,
  top: -1,
  right: 0,
  bottom: 0,
  center: -0.5,
};

function prepareDatesDifferences(datesDifferences: DatesDifferences, tickInterval: string): void {
  let datesInterval = tickInterval;

  if (datesInterval === 'week') {
    datesInterval = 'day';
  }
  if (datesInterval === 'quarter') {
    datesInterval = 'month';
  }
  if (datesDifferences[datesInterval]) {
    for (const dateUnitInterval of dateUtils.dateUnitIntervals) {
      if (datesDifferences[dateUnitInterval]) {
        datesDifferences[dateUnitInterval] = false;
        datesDifferences.count -= 1;
      }
      if (dateUnitInterval === datesInterval) {
        break;
      }
    }
  }
}

function sortingBreaks(breaks: AxisBreak[]): AxisBreak[] {
  return breaks.sort((a, b) => a.from - b.from);
}

function getMarkerDates(min: Date, max: Date, markerInterval: 0 | TimeInterval): Date[] {
  const origMin = min;

  const startDate = correctDateWithUnitBeginning(min, markerInterval);
  const endDate = correctDateWithUnitBeginning(max, markerInterval);

  let dates: Date[] = dateUtils.getSequenceByInterval(startDate, endDate, markerInterval) as Date[];
  if (dates.length && origMin > dates[0]) {
    dates = dates.slice(1);
  }
  return dates;
}

function getStripHorizontalAlignmentPosition(alignment: string): string {
  let position = 'start';
  if (alignment === 'center') {
    position = 'center';
  }
  if (alignment === 'right') {
    position = 'end';
  }
  return position;
}

function getStripVerticalAlignmentPosition(alignment: string): string {
  let position = 'start';
  if (alignment === 'center') {
    position = 'center';
  }
  if (alignment === 'bottom') {
    position = 'end';
  }
  return position;
}

function getMarkerInterval(tickInterval: ThemeValue): 0 | TimeInterval {
  let markerInterval = getNextDateUnit(tickInterval);
  if (markerInterval === 'quarter') {
    markerInterval = getNextDateUnit(markerInterval);
  }
  return markerInterval;
}

function getMarkerFormat(
  curDate: Date,
  prevDate: ThemeValue,
  tickInterval: ThemeValue,
  markerInterval: ThemeValue,
): ThemeValue {
  let format = markerInterval;
  const datesDifferences = prevDate && dateUtils.getDatesDifferences(prevDate, curDate);
  if (prevDate && tickInterval !== 'year') {
    prepareDatesDifferences(datesDifferences, tickInterval);
    format = formatHelper.getDateFormatByDifferences(datesDifferences);
  }
  return format;
}

function getMaxSide(act: (box: BBox) => number, boxes: BBox[]): number {
  return boxes.reduce((prevValue, box) => Math.max(prevValue, act(box)), 0);
}

function getDistanceByAngle(bBox: Size, rotationAngle: number): number {
  let angle = rotationAngle;
  angle = Math.abs(angle);
  angle = (angle % 180) >= 90 ? 90 - (angle % 90) : angle % 90;
  const a = angle * (Math.PI / 180);

  if (a >= Math.atan(bBox.height / bBox.width)) {
    return bBox.height / Math.abs(Math.sin(a));
  }
  return bBox.width;
}

function getMaxConstantLinePadding(constantLines: ThemeValue[]): number {
  return constantLines.reduce(
    (padding: number, options) => Math.max(padding, options.paddingTopBottom),
    0,
  );
}

function getConstantLineLabelMarginForVerticalAlignment(
  constantLines: ThemeValue[],
  alignment: string,
  labelHeight: number,
): number {
  return (
    (constantLines.some((options) => options.label.verticalAlignment === alignment)
      && labelHeight)
    || 0
  );
}

function getLeftMargin(bBox: BBox): number {
  return Math.abs(bBox.x) || 0;
}

function getRightMargin(bBox: BBox): number {
  return Math.abs(bBox.width - Math.abs(bBox.x)) || 0;
}

function generateRangesOnPoints(
  points: number[],
  edgePoints: number[],
  getRange: (a: number, b: number) => number,
): PointsRange[] {
  let maxRange: PointsRange | null = null;
  const ranges: PointsRange[] = [];

  for (let i = 1, { length } = points; i < length; i += 1) {
    const curValue: number = points[i];
    const prevValue: number = points[i - 1];
    const curRange: number = getRange(curValue, prevValue);

    /* eslint-disable-next-line @typescript-eslint/prefer-includes --
    description indexOf never matches NaN, includes would */
    if (edgePoints.indexOf(curValue) >= 0) {
      if (!maxRange || curRange > maxRange.length) {
        maxRange = { start: curValue, end: prevValue, length: curRange };
      }
    } else {
      if (maxRange && curRange < maxRange.length) {
        ranges.push(maxRange);
      } else {
        ranges.push({ start: curValue, end: prevValue, length: curRange });
      }
      maxRange = null;
    }
  }
  if (maxRange) {
    ranges.push(maxRange);
  }
  return ranges;
}

function generateAutoBreaks(
  {
    logarithmBase, type, maxAutoBreakCount,
  }: Pick<AxisOptions, 'logarithmBase' | 'type' | 'maxAutoBreakCount'>,
  series: ChartSeries[],
  { minVisible, maxVisible }: Pick<RangeInstance, 'minVisible' | 'maxVisible'>,
): AxisBreak[] {
  const breaks: AxisBreak[] = [];
  const getRange = type === 'logarithmic'
    ? (min: number, max: number): number => getLog(max / min, logarithmBase)
    : (min: number, max: number): number => max - min;

  let visibleRange = getRange(minVisible, maxVisible);
  const points = series.reduce(
    (result: number[][], s) => {
      const seriesPoints = s.getPointsInViewPort();
      result[0] = result[0].concat(seriesPoints[0]);
      result[1] = result[1].concat(seriesPoints[1]);
      return result;
    },
    [[], []],
  );

  const sortedAllPoints = points[0].concat(points[1]).sort((a, b) => b - a);
  /* eslint-disable-next-line @typescript-eslint/prefer-includes --
  description indexOf never matches NaN, includes would */
  const edgePoints = points[1].filter((p) => points[0].indexOf(p) < 0);

  let minDiff = RANGE_RATIO * visibleRange;

  const ranges = generateRangesOnPoints(sortedAllPoints, edgePoints, getRange)
    .filter(({ length }) => !!length)
    .sort((a, b) => b.length - a.length);
  const epsilon = Math.min.apply(
    null,
    ranges.map((r) => r.length),
  ) / 1000;
  const autoBreakCount = isDefined(maxAutoBreakCount)
    ? Math.min(maxAutoBreakCount, ranges.length)
    : ranges.length;

  for (let i = 0; i < autoBreakCount; i += 1) {
    if (ranges[i].length >= minDiff) {
      if (visibleRange <= ranges[i].length) {
        break;
      }
      visibleRange -= ranges[i].length;
      if (visibleRange > epsilon || visibleRange < -epsilon) {
        breaks.push({ from: ranges[i].start, to: ranges[i].end });
        minDiff = RANGE_RATIO * visibleRange;
      }
    } else {
      break;
    }
  }

  sortingBreaks(breaks);

  return breaks;
}

export default {
  linear: {
    _getStep(this: XYAxis, boxes: BBox[], rotationAngle?: number): number {
      const spacing: number = this._options.label.minSpacing;
      const func = this._isHorizontal
        ? function (box: BBox): number { return box.width + spacing; }
        : function (box: BBox): number { return box.height; };
      let maxLabelLength = getMaxSide(func, boxes);

      if (rotationAngle) {
        maxLabelLength = getDistanceByAngle(
          { width: maxLabelLength, height: this._getMaxLabelHeight(boxes, 0) },
          rotationAngle,
        );
      }

      return constants.getTicksCountInRange(this._majorTicks, this._isHorizontal ? 'x' : 'y', maxLabelLength);
    },

    _getMaxLabelHeight(boxes: BBox[], spacing: number): number {
      return getMaxSide((box) => box.height, boxes) + spacing;
    },

    _validateOverlappingMode(this: XYAxis, mode: string, displayMode?: string): string {
      if ((this._isHorizontal && (displayMode === 'rotate' || displayMode === 'stagger')) || !this._isHorizontal) {
        return constants.validateOverlappingMode(mode);
      }
      return mode;
    },

    _validateDisplayMode(this: XYAxis, mode?: string): string | undefined {
      return this._isHorizontal ? mode : 'standard';
    },

    getMarkerTrackers(this: XYAxis): SvgElementInstance[] {
      return this._markerTrackers;
    },

    _getSharpParam(this: XYAxis, opposite?: boolean): 'h' | 'v' {
      return this._isHorizontal !== Boolean(opposite) ? 'h' : 'v';
    },

    _createAxisElement(this: XYAxis): SvgElementInstance {
      return this._renderer.path([], 'line');
    },

    _updateAxisElementPosition(this: XYAxis): void {
      const axisCoord = this._axisPosition;
      const canvas = this._getCanvasStartEnd();

      this._axisElement.attr({
        points: this._isHorizontal
          ? [canvas.start, axisCoord, canvas.end, axisCoord]
          : [axisCoord, canvas.start, axisCoord, canvas.end],
      });
    },

    _getTranslatedCoord(this: XYAxis, value: ThemeValue, offset?: number): number | null {
      return this._translator.translate(value, offset) as number | null;
    },

    _initAxisPositions(this: XYAxis): void {
      if (this.customPositionIsAvailable()) {
        this._customBoundaryPosition = this.getCustomBoundaryPosition();
      }

      if (!this.customPositionIsAvailable() || this.customPositionIsBoundary()) {
        this._axisPosition = this.getPredefinedPosition(this.getResolvedBoundaryPosition());
      } else {
        this._axisPosition = this.getCustomPosition();
      }
    },

    _getTickMarkPoints(
      this: XYAxis,
      coords: Coords,
      length: number,
      tickOptions: AxisTickOptions,
    ): number[] {
      const isHorizontal = this._isHorizontal;
      const { tickOrientation } = this._options;
      const labelPosition = this._options.label.position;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let tickStartCoord: number;

      if (isDefined(tickOrientation)) {
        tickStartCoord = TICKS_CORRECTIONS[tickOrientation] * length;
      } else {
        let shift = tickOptions.shift || 0;
        if ((!isHorizontal && labelPosition === LEFT)
          || (isHorizontal && labelPosition !== BOTTOM)) {
          shift = -shift;
        }
        tickStartCoord = shift + this.getTickStartPositionShift(length);
      }
      return [
        coords.x + (isHorizontal ? 0 : tickStartCoord),
        coords.y + (isHorizontal ? tickStartCoord : 0),
        coords.x + (isHorizontal ? 0 : tickStartCoord + length),
        coords.y + (isHorizontal ? tickStartCoord + length : 0),
      ];
    },

    getTickStartPositionShift(this: XYAxis, length: number): number {
      const { width } = this._options;
      const position = this.getResolvedBoundaryPosition();
      if (length % 2 === 1) {
        return (width % 2 === 0 && (position === LEFT || position === TOP))
          || (width % 2 === 1
            && (position === RIGHT || position === BOTTOM)
            && !this.hasNonBoundaryPosition())
          ? Math.floor(-length / 2)
          : -Math.floor(length / 2);
      }
      const oddWidthShift = position === BOTTOM || position === RIGHT ? -1 : 1;
      return -length / 2 + (width % 2 === 0 ? 0 : oddWidthShift);
    },

    _getTitleCoords(this: XYAxis): Coords {
      const horizontal = this._isHorizontal;
      let x = this._axisPosition;
      let y = this._axisPosition;
      const align = this._options.title.alignment;
      const canvas = this._getCanvasStartEnd();
      const fromStartToEnd = horizontal || this._options.position === LEFT;
      const canvasStart = fromStartToEnd ? canvas.start : canvas.end;
      const canvasEnd = fromStartToEnd ? canvas.end : canvas.start;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let coord;
      if (align === LEFT) {
        coord = canvasStart;
      } else if (align === RIGHT) {
        coord = canvasEnd;
      } else {
        coord = canvas.start + (canvas.end - canvas.start) / 2;
      }

      if (horizontal) {
        x = coord;
      } else {
        y = coord;
      }
      return { x, y };
    },

    _drawTitleText(
      this: XYAxis,
      group: SvgElementInstance,
      coords?: Coords,
    ): TextSvgElementInstance | undefined {
      const options = this._options;
      const titleOptions = options.title;
      const attrs: SvgAttributes = {
        opacity: titleOptions.opacity,
        align: titleOptions.alignment,
        class: titleOptions.cssClass,
      };

      if (!titleOptions.text || !group) {
        return undefined;
      }

      const titleCoords = coords || this._getTitleCoords();
      if (!this._isHorizontal) {
        attrs.rotate = options.position === LEFT ? 270 : 90;
      }
      const text = this._renderer
        .text(titleOptions.text, titleCoords.x, titleCoords.y)
        .css(patchFontOptions(titleOptions.font))
        .attr(attrs)
        .append(group);

      this._checkTitleOverflow(text);

      return text;
    },

    _updateTitleCoords(this: XYAxis): void {
      if (this._title) {
        this._title.element.attr(this._getTitleCoords());
      }
    },

    _drawTitle(this: XYAxis): void {
      const title = this._drawTitleText(this._axisTitleGroup);
      if (title) {
        this._title = {
          element: title,
        };
      }
    },

    _measureTitle(this: XYAxis): void {
      if (this._title) {
        if (this._title.bBox && !this._title.originalSize) {
          this._title.originalSize = this._title.bBox;
        }
        this._title.bBox = this._title.element.getBBox();
      }
    },

    _drawDateMarker(
      this: XYAxis,
      date: Date,
      options: DateMarkerOptions,
      range: RangeInstance,
    ): DateMarker | undefined {
      const markerOptions: DateMarkerSettings = this._options.marker;
      const { invert } = this._translator.getBusinessRange();
      const textIndent = markerOptions.width + markerOptions.textLeftIndent;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let pathElement: SvgElementInstance | null | undefined;

      if (options.x === null) return undefined;

      if (!options.withoutStick) {
        pathElement = this._renderer.path([options.x, options.y, options.x, options.y + markerOptions.separatorHeight], 'line')
          .attr({
            'stroke-width': markerOptions.width, stroke: markerOptions.color, 'stroke-opacity': markerOptions.opacity, sharp: 'h',
          })
          .append(this._axisElementsGroup);
      }

      const text = String(this.formatLabel(date, options.labelOptions, range));

      return {
        date,
        x: options.x,
        y: options.y,
        cropped: options.withoutStick,
        label: this._renderer.text(text, options.x, options.y)
          .css(patchFontOptions(markerOptions.label.font))
          .append(this._axisElementsGroup),
        line: pathElement,
        getContentContainer(this: DateMarker): TextSvgElementInstance | null {
          return this.label;
        },
        getEnd(this: DateMarker): number {
          return this.x + (invert ? -1 : 1) * (textIndent + this.labelBBox.width);
        },
        setTitle(this: DateMarker): void {
          this.title = text;
        },
        hideLabel(this: DateMarker): void {
          (this.label as TextSvgElementInstance).dispose();
          this.label = null;
          this.title = text;
        },
        hide(this: DateMarker): void {
          if (pathElement) {
            pathElement.dispose();
            pathElement = null;
          }
          (this.label as TextSvgElementInstance).dispose();
          this.label = null;
          this.hidden = true;
        },
      } as DateMarker;
    },

    _drawDateMarkers(this: XYAxis): DateMarker[] {
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
      const that = this;
      const options = that._options;
      const translator = that._translator;
      const viewport = that._getViewportRange();
      const minBound = viewport.minVisible;
      let dateMarkers: DateMarker[] = [];

      function draw(
        markerDate: Date,
        format: ThemeValue,
        withoutStick?: boolean,
      ): DateMarker | undefined {
        return that._drawDateMarker(markerDate, {
          x: translator.translate(markerDate),
          y: markersAreaTop,
          labelOptions: that._getLabelFormatOptions(format),
          withoutStick,
        }, viewport);
      }

      if (viewport.isEmpty() || !options.marker.visible || options.argumentType !== 'datetime' || options.type === 'discrete' || that._majorTicks.length <= 1) {
        return [];
      }

      const markersAreaTop = that._axisPosition + options.marker.topIndent;
      const tickInterval = dateUtils.getDateUnitInterval(this._tickInterval);
      const markerInterval = getMarkerInterval(tickInterval);

      const markerDates = getMarkerDates(minBound, viewport.maxVisible, markerInterval);

      if (markerDates.length > 1
                || (markerDates.length === 1 && minBound < markerDates[0])) {
        dateMarkers = markerDates.reduce((markers: DateMarker[], curDate, i, dates) => {
          const marker = draw(
            curDate,
            getMarkerFormat(
              curDate,
              dates[i - 1] || (minBound < curDate && minBound),
              tickInterval,
              markerInterval,
            ),
          );
          if (marker) {
            markers.push(marker);
          }
          return markers;
        }, []);

        if (minBound < markerDates[0]) {
          const dateMarker: DateMarker | undefined = draw(
            minBound,
            getMarkerFormat(minBound, markerDates[0], tickInterval, markerInterval),
            true,
          );
          if (dateMarker) {
            dateMarkers.unshift(dateMarker);
          }
        }
      }
      return dateMarkers;
    },

    _adjustDateMarkers(this: XYAxis, offset: number): number {
      const markersOffset = offset || 0;
      const markerOptions: DateMarkerSettings = this._options.marker;
      const textIndent = markerOptions.width + markerOptions.textLeftIndent;
      const { invert } = this._translator.getBusinessRange();
      const canvas = this._getCanvasStartEnd();
      const dateMarkers = this._dateMarkers;

      if (!dateMarkers.length) {
        return markersOffset;
      }

      if (dateMarkers[0].cropped) {
        if (!this._checkMarkersPosition(invert, dateMarkers[1], dateMarkers[0])) {
          dateMarkers[0].hideLabel();
        }
      }

      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
      let prevDateMarker: DateMarker | undefined;
      dateMarkers.forEach((marker) => {
        if (marker.cropped) {
          return;
        }

        if (invert ? marker.getEnd() < canvas.end : marker.getEnd() > canvas.end) {
          marker.hideLabel();
        } else if (this._checkMarkersPosition(invert, marker, prevDateMarker)) {
          prevDateMarker = marker;
        } else {
          marker.hide();
        }
      });

      this._dateMarkers.forEach((marker) => {
        if (marker.label) {
          const { labelBBox } = marker;
          const dy = marker.y + markerOptions.textTopIndent - labelBBox.y;

          marker.label.attr({
            translateX: invert
              ? marker.x - textIndent - labelBBox.x - labelBBox.width
              : marker.x + textIndent - labelBBox.x,
            translateY: dy + markersOffset,
          });
        }

        if (marker.line) {
          marker.line.attr({
            translateY: markersOffset,
          });
        }
      });

      this._initializeMarkersTrackers(markersOffset);

      return markersOffset + markerOptions.topIndent + markerOptions.separatorHeight;
    },

    _checkMarkersPosition(
      invert: boolean | undefined,
      dateMarker: DateMarker,
      prevDateMarker?: DateMarker,
    ): boolean {
      if (prevDateMarker === undefined) {
        return true;
      }
      return invert
        ? dateMarker.x < prevDateMarker.getEnd()
        : dateMarker.x > prevDateMarker.getEnd();
    },

    _initializeMarkersTrackers(this: XYAxis, offset: number): void {
      const { separatorHeight } = this._options.marker;
      const renderer = this._renderer;
      const businessRange = this._translator.getBusinessRange();
      const canvas = this._getCanvasStartEnd();
      const group = this._axisElementsGroup;

      this._markerTrackers = this._dateMarkers
        .filter((marker) => !marker.hidden)
        .map((marker, i, markers) => {
          const nextMarker = markers[i + 1]
                        || {
                          x: canvas.end,
                          date: businessRange.max,
                        };
          const { x } = marker;
          const y = marker.y + offset;
          const markerTracker = renderer.path([
            x, y,
            x, y + separatorHeight,
            nextMarker.x, y + separatorHeight,
            nextMarker.x, y,
            x, y,
          ], 'area').attr({
            'stroke-width': 1,
            stroke: 'grey',
            fill: 'grey',
            opacity: 0.0001,
          }).append(group);

          markerTracker.data('range', { startValue: marker.date, endValue: nextMarker.date });
          if (marker.title) {
            markerTracker.setTitle(marker.title);
          }

          return markerTracker;
        });
    },

    _getLabelFormatOptions(this: XYAxis, formatString: ThemeValue): ThemeValue {
      let markerLabelOptions = this._markerLabelOptions;

      if (!markerLabelOptions) {
        markerLabelOptions = extend(
          true,
          {},
          this._options.marker.label,
        );
        this._markerLabelOptions = markerLabelOptions;
      }

      if (!isDefined(this._options.marker.label.format)) {
        markerLabelOptions.format = formatString;
      }

      return markerLabelOptions;
    },

    _adjustConstantLineLabels(this: XYAxis, constantLines: ConstantLine[]): number {
      const axisPosition = this._options.position;
      const canvas = this.getCanvas();
      const canvasLeft = canvas.left;
      const canvasRight = canvas.width - canvas.right;
      const canvasTop = canvas.top;
      const canvasBottom = canvas.height - canvas.bottom;
      const verticalCenter = canvasTop + (canvasBottom - canvasTop) / 2;
      const horizontalCenter = canvasLeft + (canvasRight - canvasLeft) / 2;
      let maxLabel = 0;

      constantLines.forEach((item) => {
        const isHorizontal = this._isHorizontal;
        const linesOptions = item.options;
        const { paddingTopBottom, paddingLeftRight } = linesOptions;
        const labelOptions = linesOptions.label;
        const labelVerticalAlignment = labelOptions.verticalAlignment;
        const labelHorizontalAlignment = labelOptions.horizontalAlignment;
        const labelIsInside = labelOptions.position === 'inside';
        const { label } = item;
        const box = item.labelBBox;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let translateX;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let translateY;

        if (label === null || box.isEmpty) {
          return;
        }

        if (isHorizontal) {
          if (labelIsInside) {
            if (labelHorizontalAlignment === LEFT) {
              translateX = item.coord - paddingLeftRight - box.x - box.width;
            } else {
              translateX = item.coord + paddingLeftRight - box.x;
            }
            switch (labelVerticalAlignment) {
              case CENTER:
                translateY = verticalCenter - box.y - box.height / 2;
                break;
              case BOTTOM:
                translateY = canvasBottom - paddingTopBottom - box.y - box.height;
                break;
              default:
                translateY = canvasTop + paddingTopBottom - box.y;
                break;
            }
          } else {
            if (axisPosition === labelVerticalAlignment) {
              maxLabel = Math.max(maxLabel, box.height + paddingTopBottom);
            }

            translateX = item.coord - box.x - box.width / 2;
            if (labelVerticalAlignment === BOTTOM) {
              translateY = canvasBottom + paddingTopBottom - box.y;
            } else {
              translateY = canvasTop - paddingTopBottom - box.y - box.height;
            }
          }
        } else if (labelIsInside) {
          if (labelVerticalAlignment === BOTTOM) {
            translateY = item.coord + paddingTopBottom - box.y;
          } else {
            translateY = item.coord - paddingTopBottom - box.y - box.height;
          }
          switch (labelHorizontalAlignment) {
            case CENTER:
              translateX = horizontalCenter - box.x - box.width / 2;
              break;
            case RIGHT:
              translateX = canvasRight - paddingLeftRight - box.x - box.width;
              break;
            default:
              translateX = canvasLeft + paddingLeftRight - box.x;
              break;
          }
        } else {
          if (axisPosition === labelHorizontalAlignment) {
            maxLabel = Math.max(maxLabel, box.width + paddingLeftRight);
          }

          translateY = item.coord - box.y - box.height / 2;
          if (labelHorizontalAlignment === RIGHT) {
            translateX = canvasRight + paddingLeftRight - box.x;
          } else {
            translateX = canvasLeft - paddingLeftRight - box.x - box.width;
          }
        }
        label.attr({
          translateX,
          translateY,
        });
      });

      return maxLabel;
    },

    _drawConstantLinesForEstimating(this: XYAxis, constantLines: ThemeValue[]): SvgElementInstance {
      const renderer = this._renderer;
      const group = renderer.g();

      constantLines.forEach((options) => {
        this._drawConstantLineLabelText(options.label.text, 0, 0, options.label, group).attr({ align: 'center' });
      });

      return group.append(renderer.root);
    },

    _estimateLabelHeight(this: XYAxis, bBox: BBox, labelOptions: AxisLabelOptions): number {
      let { height } = bBox;
      const { drawingType } = labelOptions;

      if (this._validateDisplayMode(drawingType) === 'stagger' || this._validateOverlappingMode(labelOptions.overlappingBehavior, drawingType) === 'stagger') {
        height = height * 2 + labelOptions.staggeringSpacing;
      }

      if (this._validateDisplayMode(drawingType) === 'rotate' || this._validateOverlappingMode(labelOptions.overlappingBehavior, drawingType) === 'rotate') {
        const sinCos = getCosAndSin(labelOptions.rotationAngle);
        height = height * sinCos.cos + bBox.width * sinCos.sin;
      }

      return (height && (height + labelOptions.indentFromAxis || 0)) || 0;
    },

    estimateMargins(this: XYAxis, canvas: Canvas): Bounds {
      this.updateCanvas(canvas);

      const { position, placeholderSize } = this._options;

      const range = this._getViewportRange();
      const ticksData = this._createTicksAndLabelFormat(range);
      const { ticks, tickInterval } = ticksData;
      const options = this._options;
      const constantLineOptions = this._outsideConstantLines
        .filter((l) => l.labelOptions.visible)
        .map((l): ThemeValue => l.options);
      const rootElement = this._renderer.root;
      const labelIsVisible = options.label.visible && !range.isEmpty() && ticks.length;
      const labelValue = labelIsVisible
        && this.formatLabel(
          ticks[ticks.length - 1],
          options.label,
          undefined,
          undefined,
          tickInterval,
          ticks,
        );
      const labelElement = labelIsVisible && this._renderer.text(labelValue, 0, 0)
        .css(this._textFontStyles)
        .attr(this._textOptions)
        .append(rootElement);
      const titleElement = this._drawTitleText(rootElement, { x: 0, y: 0 });
      const constantLinesLabelsElement = this._drawConstantLinesForEstimating(constantLineOptions);
      const labelBox = (!options.label.template && labelElement && labelElement.getBBox()) || {
        x: 0, y: 0, width: 0, height: 0,
      };
      const titleBox = (titleElement && titleElement.getBBox()) || {
        x: 0, y: 0, width: 0, height: 0,
      };
      const constantLinesBox = constantLinesLabelsElement.getBBox();
      const titleHeight = titleBox.height ? titleBox.height + options.title.margin : 0;
      const labelHeight = this._estimateLabelHeight(labelBox, options.label);
      const constantLinesHeight = constantLinesBox.height
        ? constantLinesBox.height + getMaxConstantLinePadding(constantLineOptions)
        : 0;
      const height = labelHeight + titleHeight;
      const margins: Bounds = {
        left: Math.max(getLeftMargin(labelBox), getLeftMargin(constantLinesBox)),
        right: Math.max(getRightMargin(labelBox), getRightMargin(constantLinesBox)),
        top: (options.position === 'top' ? height : 0) + getConstantLineLabelMarginForVerticalAlignment(constantLineOptions, 'top', constantLinesHeight),
        bottom: (options.position !== 'top' ? height : 0) + getConstantLineLabelMarginForVerticalAlignment(constantLineOptions, 'bottom', constantLinesHeight),
      };

      if (placeholderSize) {
        margins[position] = placeholderSize;
      }

      if (labelElement) {
        labelElement.remove();
      }
      if (titleElement) {
        titleElement.remove();
      }
      if (constantLinesLabelsElement) {
        constantLinesLabelsElement.remove();
      }

      return margins;
    },

    _checkAlignmentConstantLineLabels(this: XYAxis, labelOptions: ThemeValue): void {
      const { position } = labelOptions;
      let verticalAlignment = (labelOptions.verticalAlignment || '').toLowerCase();
      let horizontalAlignment = (labelOptions.horizontalAlignment || '').toLowerCase();

      if (this._isHorizontal) {
        if (position === 'outside') {
          verticalAlignment = verticalAlignment === BOTTOM ? BOTTOM : TOP;
          horizontalAlignment = CENTER;
        } else {
          if (verticalAlignment !== CENTER && verticalAlignment !== BOTTOM) {
            verticalAlignment = TOP;
          }
          horizontalAlignment = horizontalAlignment === LEFT ? LEFT : RIGHT;
        }
      } else if (position === 'outside') {
        verticalAlignment = CENTER;
        horizontalAlignment = horizontalAlignment === LEFT ? LEFT : RIGHT;
      } else {
        verticalAlignment = verticalAlignment === BOTTOM ? BOTTOM : TOP;
        if (horizontalAlignment !== RIGHT && horizontalAlignment !== CENTER) {
          horizontalAlignment = LEFT;
        }
      }

      labelOptions.verticalAlignment = verticalAlignment;
      labelOptions.horizontalAlignment = horizontalAlignment;
    },

    _getConstantLineLabelsCoords(
      this: XYAxis,
      value: number,
      lineLabelOptions: ThemeValue,
    ): Coords {
      let x = value;
      let y = value;

      if (this._isHorizontal) {
        y = this._orthogonalPositions[lineLabelOptions.verticalAlignment === 'top' ? 'start' : 'end'];
      } else {
        x = this._orthogonalPositions[lineLabelOptions.horizontalAlignment === 'right' ? 'end' : 'start'];
      }
      return { x, y };
    },

    _getAdjustedStripLabelCoords(
      strip: LabeledStrip,
    ): { translateX: number; translateY: number } {
      const stripOptions = strip.options;
      const { paddingTopBottom, paddingLeftRight } = stripOptions;
      const { horizontalAlignment, verticalAlignment } = stripOptions.label;
      const box = strip.labelBBox;
      const labelHeight = box.height;
      const labelWidth = box.width;
      const { labelCoords } = strip;
      let y = labelCoords.y - box.y;
      let x = labelCoords.x - box.x;

      if (verticalAlignment === TOP) {
        y += paddingTopBottom;
      } else if (verticalAlignment === CENTER) {
        y -= labelHeight / 2;
      } else if (verticalAlignment === BOTTOM) {
        y -= paddingTopBottom + labelHeight;
      }

      if (horizontalAlignment === LEFT) {
        x += paddingLeftRight;
      } else if (horizontalAlignment === CENTER) {
        x -= labelWidth / 2;
      } else if (horizontalAlignment === RIGHT) {
        x -= paddingLeftRight + labelWidth;
      }

      return { translateX: x, translateY: y };
    },

    _adjustTitle(this: XYAxis, offset: number): void {
      const titleOffset = offset || 0;
      if (!this._title) {
        return;
      }

      const options = this._options;
      const { position } = options;
      const { margin } = options.title;
      const title = this._title;
      const boxTitle = title.bBox;
      const {
        x, y, width, height,
      } = boxTitle;
      const axisPosition = this._axisPosition;
      const loCoord = axisPosition - margin - titleOffset;
      const hiCoord = axisPosition + margin + titleOffset;
      const params: SvgAttributes = {};

      if (this._isHorizontal) {
        if (position === TOP) {
          params.translateY = loCoord - (y + height);
        } else {
          params.translateY = hiCoord - y;
        }
      } else if (position === LEFT) {
        params.translateX = loCoord - (x + width);
      } else {
        params.translateX = hiCoord - x;
      }
      title.element.attr(params);
    },

    _checkTitleOverflow(this: XYAxis, titleElement?: TextSvgElementInstance): void {
      if (!this._title && !titleElement) {
        return;
      }

      const canvasLength = this._getScreenDelta();
      const title = titleElement
        ? { bBox: titleElement.getBBox(), element: titleElement }
        : this._title;
      const titleOptions = this._options.title;
      const boxTitle = title.bBox;

      if ((this._isHorizontal ? boxTitle.width : boxTitle.height) > canvasLength) {
        title.element.setMaxSize(canvasLength, undefined, {
          wordWrap: titleOptions.wordWrap || 'none',
          textOverflow: titleOptions.textOverflow || 'ellipsis',
        });
        this._wrapped = titleOptions.wordWrap && titleOptions.wordWrap !== 'none';
      } else {
        const moreThanOriginalSize = title.originalSize
          && canvasLength
            > (this._isHorizontal ? title.originalSize.width : title.originalSize.height);
        if (!this._wrapped && moreThanOriginalSize) {
          title.element.restoreText();
        }
      }
    },

    coordsIn(this: XYAxis, x: number, y: number): boolean {
      const canvas = this.getCanvas();
      const { isHorizontal, position } = this._options;
      const coord = isHorizontal ? y : x;

      if ((isHorizontal && (x < canvas.left || x > (canvas.width - canvas.right)))
                || (!isHorizontal && (y < canvas.top || y > (canvas.height - canvas.bottom)))) {
        return false;
      }
      if (
        (isHorizontal && position === constants.top)
        || (!isHorizontal && position === constants.left)
      ) {
        return coord < canvas[position];
      }
      return coord > canvas[isHorizontal ? 'height' : 'width'] - canvas[position];
    },

    _boundaryTicksVisibility: {
      min: true,
      max: true,
    },

    adjust(this: XYAxis): void {
      const seriesData = this._seriesData;
      const viewport = this._series.filter((s) => s.isVisible()).reduce((range, s): ThemeValue => {
        let axisRange = range;
        const seriesRange = s.getViewport();
        const minWithSeries = axisRange.min < seriesRange.min ? axisRange.min : seriesRange.min;
        axisRange.min = isDefined(seriesRange.min) ? minWithSeries : axisRange.min;
        const maxWithSeries = axisRange.max > seriesRange.max ? axisRange.max : seriesRange.max;
        axisRange.max = isDefined(seriesRange.max) ? maxWithSeries : axisRange.max;
        if (s.showZero) {
          axisRange = new Range(axisRange);
          axisRange.correctValueZeroLevel();
        }
        return axisRange;
      }, {});

      if (isDefined(viewport.min) && isDefined(viewport.max)) {
        seriesData.minVisible = viewport.min;
        seriesData.maxVisible = viewport.max;
      }

      seriesData.userBreaks = this._getScaleBreaks(this._options, {
        minVisible: seriesData.minVisible,
        maxVisible: seriesData.maxVisible,
      }, this._series, this.isArgumentAxis);

      this._translator.updateBusinessRange(this._getViewportRange());
    },

    hasWrap(this: XYAxis): boolean | undefined {
      return this._wrapped;
    },
    getAxisPosition(this: XYAxis): number {
      return this._axisPosition;
    },

    _getStick(this: XYAxis): boolean {
      return !this._options.valueMarginsEnabled;
    },

    _getStripLabelCoords(
      this: XYAxis,
      from: number,
      to: number,
      stripLabelOptions: ThemeValue,
    ): { x: ThemeValue; y: ThemeValue } {
      const orthogonalPositions = this._orthogonalPositions;
      const isHorizontal = this._isHorizontal;
      const { horizontalAlignment, verticalAlignment } = stripLabelOptions;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let x;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let y;

      if (isHorizontal) {
        if (horizontalAlignment === CENTER) {
          x = from + (to - from) / 2;
        } else if (horizontalAlignment === LEFT) {
          x = from;
        } else if (horizontalAlignment === RIGHT) {
          x = to;
        }
        y = orthogonalPositions[getStripVerticalAlignmentPosition(verticalAlignment)];
      } else {
        x = orthogonalPositions[getStripHorizontalAlignmentPosition(horizontalAlignment)];
        if (verticalAlignment === TOP) {
          y = from;
        } else if (verticalAlignment === CENTER) {
          y = to + (from - to) / 2;
        } else if (verticalAlignment === BOTTOM) {
          y = to;
        }
      }

      return { x, y };
    },

    _getTranslatedValue(this: XYAxis, value: ThemeValue, offset?: number): Coords {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let interval;
      if (this._options.type === 'semidiscrete') {
        interval = this._options.tickInterval;
      }
      const pos1 = this._translator.translate(value, offset, false, interval);
      const pos2 = this._axisPosition;
      const isHorizontal = this._isHorizontal;
      return {
        x: isHorizontal ? pos1 : pos2,
        y: isHorizontal ? pos2 : pos1,
      };
    },

    areCoordsOutsideAxis(this: XYAxis, coords: Coords): boolean {
      const coord = this._isHorizontal ? coords.x : coords.y;

      const visibleArea = this.getVisibleArea();
      if (coord < visibleArea[0] || coord > visibleArea[1]) {
        return true;
      }
      return false;
    },

    _getSkippedCategory(this: XYAxis, ticks: Tick[]): ThemeValue {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let skippedCategory;

      if (this._options.type === constants.discrete && this._tickOffset && ticks.length !== 0) {
        skippedCategory = ticks[ticks.length - 1];
      }

      return skippedCategory;
    },

    _filterBreaks(
      breaks: AxisBreak[],
      viewport: Pick<RangeInstance, 'minVisible' | 'maxVisible'>,
      breakStyle: AxisOptions['breakStyle'],
    ): VisibleAxisBreak[] {
      const { minVisible, maxVisible } = viewport;
      const breakSize: number = breakStyle ? breakStyle.width : 0;

      return breaks.reduce((result: VisibleAxisBreak[], currentBreak) => {
        let { from, to } = currentBreak;
        const lastResult = result[result.length - 1];

        if (!isDefined(from) || !isDefined(to)) {
          return result;
        }
        if (from > to) {
          [from, to] = [to, from];
        }
        if (result.length && from < lastResult.to) {
          if (to > lastResult.to) {
            lastResult.to = to > maxVisible ? maxVisible : to;
            if (lastResult.gapSize) {
              lastResult.gapSize = undefined;
              lastResult.cumulativeWidth += breakSize;
            }
          }
        } else if (
          (from >= minVisible && from < maxVisible)
          || (to <= maxVisible && to > minVisible)
        ) {
          from = from >= minVisible ? from : minVisible;
          to = to <= maxVisible ? to : maxVisible;
          if (to - from < maxVisible - minVisible) {
            const newBreak: VisibleAxisBreak = {
              from,
              to,
              cumulativeWidth: (lastResult?.cumulativeWidth ?? 0) + breakSize,
            };
            if (currentBreak.gapSize) {
              newBreak.gapSize = dateUtils.convertMillisecondsToDateUnits(to - from);
              newBreak.cumulativeWidth = lastResult?.cumulativeWidth ?? 0;
            }
            result.push(newBreak);
          }
        }
        return result;
      }, []);
    },

    _getScaleBreaks(
      this: XYAxis,
      axisOptions: AxisOptions,
      viewport: Pick<RangeInstance, 'minVisible' | 'maxVisible'>,
      series: ChartSeries[],
      isArgumentAxis?: boolean,
    ): AxisBreak[] {
      let breaks: AxisBreak[] = (axisOptions.breaks || []).map((b: ThemeValue) => ({
        from: this.parser(b.startValue),
        to: this.parser(b.endValue),
      }));
      if (axisOptions.type !== 'discrete' && axisOptions.dataType === 'datetime' && axisOptions.workdaysOnly) {
        breaks = breaks.concat(generateDateBreaks(
          viewport.minVisible,
          viewport.maxVisible,
          axisOptions.workWeek,
          axisOptions.singleWorkdays,
          axisOptions.holidays,
        ));
      }
      if (!isArgumentAxis && axisOptions.type !== 'discrete' && axisOptions.dataType !== 'datetime'
                && axisOptions.autoBreaksEnabled && axisOptions.maxAutoBreakCount !== 0) {
        breaks = breaks.concat(generateAutoBreaks(axisOptions, series, viewport));
      }
      return sortingBreaks(breaks);
    },

    _drawBreak(
      this: XYAxis,
      translatedEnd: number,
      positionFrom: number,
      positionTo: number,
      width: number,
      options: BreakOptions,
      group: SvgElementInstance,
    ): void {
      const breakStart = translatedEnd - (!this._translator.isInverted() ? width + 1 : 0);
      const sharpDirection = options.isHorizontal ? 'h' : 'v';
      const attr = {
        'stroke-width': 1,
        stroke: options.borderColor,
        sharp: !options.isWaved ? sharpDirection : undefined,
      };
      const spaceAttr = {
        stroke: options.color,
        'stroke-width': width,
      };
      const getLinePoints = this._isHorizontal
        ? rotateLine
        : function (p: number[]): number[] { return p; };
      const drawer = getLineDrawer(
        this._renderer,
        group,
        getLinePoints,
        positionFrom,
        breakStart,
        positionTo,
        options.isWaved,
      );

      drawer(width / 2, spaceAttr);
      drawer(0, attr);
      drawer(width, attr);
    },

    _createBreakClipRect(this: XYAxis, from: number, to: number): string | undefined {
      const canvas = this._canvas;
      const clipWidth = to - from;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let clipRect: SvgElementInstance;

      if (this._isHorizontal) {
        clipRect = this._renderer.clipRect(canvas.left, from, canvas.width, clipWidth);
      } else {
        clipRect = this._renderer.clipRect(from, canvas.top, clipWidth, canvas.height);
      }

      this._breaksElements = this._breaksElements || [];
      this._breaksElements.push(clipRect);

      return clipRect.id;
    },

    _createBreaksGroup(this: XYAxis, clipFrom: number, clipTo: number): SvgElementInstance {
      const group = this._renderer.g().attr({
        class: `${this._axisCssPrefix}breaks`,
        'clip-path': this._createBreakClipRect(clipFrom, clipTo),
      }).append(this._scaleBreaksGroup);

      this._breaksElements = this._breaksElements || [];
      this._breaksElements.push(group);
      return group;
    },

    _disposeBreaksGroup(this: XYAxis): void {
      (this._breaksElements || []).forEach((clipRect) => {
        clipRect.dispose();
      });

      this._breaksElements = null;
    },

    drawScaleBreaks(this: XYAxis, customCanvas?: { start: number; end: number }): void {
      const options = this._options;
      const { breakStyle, position } = options;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let positionFrom: number;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let positionTo: number;
      const breaks = this._translator.getBusinessRange().breaks || [];
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let additionGroup: SvgElementInstance;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let additionBreakFrom: number;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let additionBreakTo: number;

      this._disposeBreaksGroup();

      if (!(breaks && breaks.length)) {
        return;
      }

      const breakOptions: BreakOptions = {
        color: this._options.containerColor,
        borderColor: breakStyle.color,
        isHorizontal: this._isHorizontal,
        isWaved: breakStyle.line.toLowerCase() !== 'straight',
      };

      if (customCanvas) {
        positionFrom = customCanvas.start;
        positionTo = customCanvas.end;
      } else {
        positionFrom = this._orthogonalPositions.start
          - (options.visible && !this._axisShift && (position === LEFT || position === TOP)
            ? SCALE_BREAK_OFFSET
            : 0);
        positionTo = this._orthogonalPositions.end
          + (options.visible && (position === RIGHT || position === BOTTOM)
            ? SCALE_BREAK_OFFSET
            : 0);
      }

      const mainGroup = this._createBreaksGroup(positionFrom, positionTo);

      if (this._axisShift && options.visible) {
        additionBreakFrom = this._axisPosition - this._axisShift - SCALE_BREAK_OFFSET;
        additionBreakTo = additionBreakFrom + SCALE_BREAK_OFFSET * 2;
        additionGroup = this._createBreaksGroup(additionBreakFrom, additionBreakTo);
      }

      breaks.forEach((br) => {
        if (!br.gapSize) {
          const breakCoord = this._getTranslatedCoord(br.to) as number;
          this._drawBreak(
            breakCoord,
            positionFrom,
            positionTo,
            breakStyle.width,
            breakOptions,
            mainGroup,
          );
          if (this._axisShift && options.visible) {
            this._drawBreak(
              breakCoord,
              additionBreakFrom,
              additionBreakTo,
              breakStyle.width,
              breakOptions,
              additionGroup,
            );
          }
        }
      });
    },

    _getSpiderCategoryOption: noop,

    shift(this: XYAxis, margins: ThemeValue): void {
      const options = this._options;
      const { isHorizontal } = options;
      const axesSpacing = this.getMultipleAxesSpacing();
      const constantLinesGroups = this._axisConstantLineGroups;

      function shiftGroup(side: string, group: SvgElementInstance | ConstantLineGroups): number {
        const attr = {
          translateX: 0,
          translateY: 0,
        };
        const shift: number = margins[side] ? margins[side] + axesSpacing : 0;

        attr[isHorizontal ? 'translateY' : 'translateX'] = (side === LEFT || side === TOP ? -1 : 1) * shift;

        (group[side] || group).attr(attr);
        return shift;
      }

      this._axisShift = shiftGroup(options.position, this._axisGroup);
      shiftGroup(options.position, this._axisElementsGroup);

      (isHorizontal ? [TOP, BOTTOM] : [LEFT, RIGHT]).forEach((side) => {
        shiftGroup(side, constantLinesGroups.above);
        shiftGroup(side, constantLinesGroups.under);
      });
    },

    getCustomPosition(this: XYAxis, position?: ThemeValue): number {
      const orthogonalAxis = this.getOrthogonalAxis() as AxisInstance;
      const resolvedPosition = position ?? this.getResolvedPositionOption();
      const { offset } = this.getOptions();
      const orthogonalTranslator = orthogonalAxis.getTranslator();
      const orthogonalAxisType = orthogonalAxis.getOptions().type;
      let validPosition = orthogonalAxis.validateUnit(resolvedPosition);
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let currentPosition: number;

      /* eslint-disable-next-line @typescript-eslint/prefer-includes --
      description indexOf never matches NaN, includes would */
      if (orthogonalAxisType === 'discrete' && (!orthogonalTranslator._categories || orthogonalTranslator._categories.indexOf(validPosition) < 0)) {
        validPosition = undefined;
      }

      if (this.positionIsBoundary(resolvedPosition)) {
        currentPosition = this.getPredefinedPosition(resolvedPosition);
      } else if (!isDefined(validPosition)) {
        currentPosition = this.getPredefinedPosition(this.getOptions().position);
      } else {
        currentPosition = orthogonalTranslator.to(validPosition, -1);
      }

      if (isFinite(currentPosition) && offset !== undefined && isFinite(offset)) {
        currentPosition += offset;
      }

      return currentPosition;
    },

    getCustomBoundaryPosition(this: XYAxis, position?: ThemeValue): ThemeValue {
      const { customPosition, offset } = this.getOptions();
      const resolvedPosition = position ?? this.getResolvedPositionOption();
      const orthogonalAxis = this.getOrthogonalAxis() as AxisInstance;
      const orthogonalTranslator = orthogonalAxis.getTranslator();
      const visibleArea = orthogonalTranslator.getCanvasVisibleArea();

      if (
        !isDefined(orthogonalAxis._orthogonalPositions)
        || orthogonalTranslator.canvasLength === 0
      ) {
        return undefined;
      }

      const currentPosition = this.getCustomPosition(resolvedPosition);

      if (!isDefined(currentPosition)) {
        return this.getResolvedBoundaryPosition();
      }
      if (isDefined(customPosition)) {
        if (currentPosition <= visibleArea.min) {
          return this._isHorizontal ? TOP : LEFT;
        }
        if (currentPosition >= visibleArea.max) {
          return this._isHorizontal ? BOTTOM : RIGHT;
        }
      } else if (isDefined(offset)) {
        if (currentPosition <= this._orthogonalPositions.start) {
          return this._isHorizontal ? TOP : LEFT;
        }
        if (currentPosition >= this._orthogonalPositions.end) {
          return this._isHorizontal ? BOTTOM : RIGHT;
        }
      }

      return currentPosition;
    },

    getResolvedPositionOption(this: XYAxis): ThemeValue {
      const options = this.getOptions();
      return options.customPosition ?? options.position;
    },

    customPositionIsAvailable(this: XYAxis): boolean {
      const options = this.getOptions();
      return (
        isDefined(this.getOrthogonalAxis())
        && (isDefined(options.customPosition)
          || (options.offset !== undefined && isFinite(options.offset)))
      );
    },

    hasNonBoundaryPosition(this: XYAxis): boolean {
      return this.customPositionIsAvailable() && !this.customPositionIsBoundary();
    },

    getResolvedBoundaryPosition(this: XYAxis): string {
      return this.customPositionIsBoundary()
        ? this._customBoundaryPosition as string
        : this.getOptions().position;
    },

    customPositionEqualsToPredefined(this: XYAxis): boolean {
      return (
        this.customPositionIsBoundary()
        && this._customBoundaryPosition === this.getOptions().position
      );
    },

    customPositionIsBoundary(this: XYAxis): boolean {
      return this.positionIsBoundary(this._customBoundaryPosition);
    },

    positionIsBoundary(position: string): boolean {
      return [TOP, LEFT, BOTTOM, RIGHT].includes(position);
    },

    getPredefinedPosition(this: XYAxis, position: string): number {
      return this._orthogonalPositions?.[
        position === TOP || position === LEFT ? 'start' : 'end'
      ] as number;
    },

    resolveOverlappingForCustomPositioning(this: XYAxis, oppositeAxes: XYAxis[]): void {
      if (
        !this.hasNonBoundaryPosition()
        && !this.customPositionIsBoundary()
        && !oppositeAxes.some((a) => a.hasNonBoundaryPosition())
      ) {
        return;
      }

      const overlappingObj: { axes: XYAxis[]; ticks: Tick[] } = {
        axes: [],
        ticks: [],
      };

      oppositeAxes
        .filter((orthogonalAxis) => orthogonalAxis.pane === this.pane)
        .forEach((orthogonalAxis) => {
          for (let i = 0; i < this._majorTicks.length; i += 1) {
            const tick = this._majorTicks[i];
            const { label } = tick;
            if (label) {
              if (
                !overlappingObj.axes.includes(orthogonalAxis)
                && this._detectElementsOverlapping(label, orthogonalAxis._axisElement)
              ) {
                overlappingObj.axes.push(orthogonalAxis);
                this._shiftThroughOrthogonalAxisOverlappedTick(label, orthogonalAxis);
              }

              const overlapsOppositeLabel = orthogonalAxis._majorTicks.some((oppositeTick) => {
                const oppositeLabel = oppositeTick.label;
                return oppositeLabel && this._detectElementsOverlapping(label, oppositeLabel);
              });
              if (overlapsOppositeLabel) {
                overlappingObj.ticks.push(tick);
                this._shiftThroughAxisOverlappedTick(tick);
                i = this._majorTicks.length;
              }
            }
            if (tick.mark && !overlappingObj.ticks.includes(tick)) {
              if (this._isHorizontal && tick.mark.attr('translateY')) {
                tick.mark.attr({ translateY: 0 });
              } else if (!this._isHorizontal && tick.mark.attr('translateX')) {
                tick.mark.attr({ translateX: 0 });
              }
            }
          }
        });
    },

    _shiftThroughOrthogonalAxisOverlappedTick(
      this: XYAxis,
      label: SvgElementInstance,
      orthogonalAxis: XYAxis,
    ): void {
      const labelBBox = label.getBBox();
      const orthogonalAxisPosition = orthogonalAxis.getAxisPosition();
      const orthogonalAxisLabelOptions = orthogonalAxis.getOptions().label;
      const orthogonalAxisLabelPosition = orthogonalAxisLabelOptions.position;
      const orthogonalAxisLabelIndent = orthogonalAxisLabelOptions.indentFromAxis / 2;
      const translateCoordName = this._isHorizontal ? 'translateX' : 'translateY';
      const defaultOrthogonalAxisLabelPosition = this._isHorizontal ? LEFT : TOP;
      const translate = label.attr(translateCoordName);
      const labelCoord = (this._isHorizontal ? labelBBox.x : labelBBox.y) + translate;
      const labelSize = this._isHorizontal ? labelBBox.width : labelBBox.height;
      const outsidePart = orthogonalAxisPosition - labelCoord;
      const insidePart = labelCoord + labelSize - orthogonalAxisPosition;
      const attr: SvgAttributes = {};

      attr[translateCoordName] = translate;

      if (outsidePart > 0 && insidePart > 0) {
        if (insidePart - outsidePart > 1) {
          attr[translateCoordName] += outsidePart + orthogonalAxisLabelIndent;
        } else if (outsidePart - insidePart > 1) {
          attr[translateCoordName] -= insidePart + orthogonalAxisLabelIndent;
        } else {
          attr[translateCoordName]
            += orthogonalAxisLabelPosition === defaultOrthogonalAxisLabelPosition
              ? outsidePart + orthogonalAxisLabelIndent
              : -(insidePart + orthogonalAxisLabelIndent);
        }

        label.attr(attr);
      }
    },

    _shiftThroughAxisOverlappedTick(this: XYAxis, tick: Tick): void {
      const { label } = tick;

      if (!label) {
        return;
      }

      const labelBBox = label.getBBox();
      const tickMarkBBox = tick.mark?.getBBox();
      const axisPosition = this.getAxisPosition();
      const labelOptions = this.getOptions().label;
      const labelIndent = labelOptions.indentFromAxis;
      const labelPosition = labelOptions.position;
      const defaultLabelPosition = this._isHorizontal ? TOP : LEFT;
      const translateCoordName = this._isHorizontal ? 'translateY' : 'translateX';
      const translate = label.attr(translateCoordName);
      const labelCoord = (this._isHorizontal ? labelBBox.y : labelBBox.x) + translate;
      const labelSize = this._isHorizontal ? labelBBox.height : labelBBox.width;
      const attr: SvgAttributes = {};

      attr[translateCoordName] = translate + (labelPosition === defaultLabelPosition
        ? axisPosition - labelCoord + labelIndent
        : -(labelCoord - axisPosition + labelSize + labelIndent));
      label.attr(attr);

      if (tick.mark && tickMarkBBox) {
        const markerSize = this._isHorizontal ? tickMarkBBox.height : tickMarkBBox.width;
        const dir = labelPosition === defaultLabelPosition ? 1 : -1;
        attr[translateCoordName] = dir * (markerSize - 1);
        tick.mark.attr(attr);
      }
    },

    _detectElementsOverlapping(
      element1?: SvgElementInstance | null,
      element2?: SvgElementInstance | null,
    ): boolean {
      if (!element1 || !element2) {
        return false;
      }

      const bBox1 = element1.getBBox();
      const x1 = bBox1.x + element1.attr('translateX');
      const y1 = bBox1.y + element1.attr('translateY');

      const bBox2 = element2.getBBox();
      const x2 = bBox2.x + element2.attr('translateX');
      const y2 = bBox2.y + element2.attr('translateY');

      return ((x2 >= x1 && x2 <= x1 + bBox1.width) || (x1 >= x2 && x1 <= x2 + bBox2.width))
                && ((y2 >= y1 && y2 <= y1 + bBox1.height) || (y1 >= y2 && y1 <= y2 + bBox2.height));
    },
  },
};

function getLineDrawer(
  renderer: RendererInstance,
  root: SvgElementInstance,
  rotatePoints: (points: number[]) => number[],
  positionFrom: number,
  breakStart: number,
  positionTo: number,
  isWaved: boolean,
): LineDrawer {
  const elementType = isWaved ? 'bezier' : 'line';
  const group = renderer.g().append(root);

  return function (offset: number, attr: SvgAttributes): void {
    renderer
      .path(
        rotatePoints(getPoints(positionFrom, breakStart, positionTo, offset, isWaved)),
        elementType,
      )
      .attr(attr)
      .append(group);
  };
}

function getPoints(
  positionFrom: number,
  breakStart: number,
  positionTo: number,
  offset: number,
  isWaved: boolean,
): number[] {
  let start = breakStart;
  if (!isWaved) {
    return [positionFrom, start + offset, positionTo, start + offset];
  }

  start += offset;

  const topPoint = start + WAVED_LINE_TOP;
  const centerPoint = start + WAVED_LINE_CENTER;
  const bottomPoint = start + WAVED_LINE_BOTTOM;
  const points = [[positionFrom, centerPoint]];

  for (
    let currentPosition: number = positionFrom;
    currentPosition < positionTo + WAVED_LINE_LENGTH;
    currentPosition += WAVED_LINE_LENGTH
  ) {
    points.push([
      currentPosition + 6,
      topPoint,
      currentPosition + 6,
      topPoint,
      currentPosition + 12,
      centerPoint,
      currentPosition + 18,
      bottomPoint,
      currentPosition + 18,
      bottomPoint,
      currentPosition + 24,
      centerPoint,
    ]);
  }
  return ([] as number[]).concat.apply([], points);
}

function rotateLine(lineCoords: number[]): number[] {
  const points: number[] = [];

  for (let i = 0; i < lineCoords.length; i += 2) {
    points.push(lineCoords[i + 1]);
    points.push(lineCoords[i]);
  }
  return points;
}
