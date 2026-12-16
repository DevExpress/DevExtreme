import { registerComponent } from '@ts/core/component_registrator';
import { noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { each as _each } from '@ts/core/utils/iterator';
import { getPrecision } from '@ts/core/utils/math';
import { getHeight } from '@ts/core/utils/size';
import { isDefined as _isDefined, type } from '@ts/core/utils/type';
import { hasWindow } from '@ts/core/utils/window';
import type { XYAxis } from '@ts/viz/axes/xy_axes';
import type {
  ChartDrawOptions, PanesBorderOptions, PreparedDrawOptions,
} from '@ts/viz/chart_components/base_chart';
import type { CrosshairPane } from '@ts/viz/chart_components/crosshair';
import { Crosshair, getMargins } from '@ts/viz/chart_components/crosshair';
import { LayoutManager } from '@ts/viz/chart_components/layout_manager';
import multiAxesSynchronizer from '@ts/viz/chart_components/multi_axes_synchronizer';
import { ScrollBar } from '@ts/viz/chart_components/scroll_bar';
import shutterZoom from '@ts/viz/chart_components/shutter_zoom';
import zoomAndPan from '@ts/viz/chart_components/zoom_and_pan';
import { plugins } from '@ts/viz/core/annotations';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { setupWidgetPrototype } from '@ts/viz/core/helpers';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type {
  BBox, Bounds, Canvas, Coords, Size,
} from '@ts/viz/core/types';
import type { Pane as PaneSize } from '@ts/viz/core/utils';
import {
  convertVisualRangeObject, extractColor,
  getCategoriesInfo,
  getLog, isRelativeHeightPane,
  map as _map, normalizePanesHeight,
  PANE_PADDING,
  rangesAreEqual,
  updatePanesCanvases,
} from '@ts/viz/core/utils';
import type { ChartSeries } from '@ts/viz/series/base_series';
import rangeDataCalculator from '@ts/viz/series/helpers/range_data_calculator';
import type { PointInstance } from '@ts/viz/series/points/base_point';
import { Range } from '@ts/viz/translators/range';
import { prepareSegmentRectPoints } from '@ts/viz/utils';

import type { Pane } from './chart_components/advanced_chart';
import { AdvancedChart } from './chart_components/advanced_chart';
import { overlapping } from './chart_components/base_chart';

const DEFAULT_PANE_NAME = 'default';
const DEFAULT_PANES = [{
  name: DEFAULT_PANE_NAME,
  border: {},
}];
const DISCRETE = 'discrete';

const { isArray } = Array;

type MarginSide = keyof Bounds;

type SideMargins = Partial<Bounds>;

interface AxesMargins extends SideMargins {
  panes: Record<string, SideMargins>;
}

type PanesCanvases = Record<string, Canvas>;

type ScrollBarInstance = InstanceType<typeof ScrollBar>;

type AxisLikeElement = XYAxis | ScrollBarInstance;

type MarginsGetter = (axis: AxisLikeElement) => Bounds;

interface MarkerPoint {
  seriesIndex: number;
  argument: ThemeValue;
  value: ThemeValue;
  size: number;
  x?: number;
  y?: number;
}

interface MarkersSeriesInfo {
  name: string;
  index: number;
  points: MarkerPoint[];
}

interface OverloadInfo {
  [seriesIndex: number]: number;
  pointsCount: number;
  total: number;
  continuousSeries: number;
}

type OverloadedSeries = Record<number, OverloadInfo | null>;

interface MarkersInfo {
  series: MarkersSeriesInfo[];
  overloadedSeries: OverloadedSeries;
}

interface OverlayCoords {
  x?: number;
  y?: number;
}

function getFirstAxisNameForPane(
  axes: XYAxis[],
  paneName: string,
  defaultPane: string,
): string | undefined {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let result: string | undefined;
  for (const axis of axes) {
    if (axis.pane === paneName || (axis.pane === undefined && paneName === defaultPane)) {
      result = axis.name;
      break;
    }
  }
  if (!result) {
    result = axes[0].name;
  }
  return result;
}

function changeVisibilityAxisGrids(
  axis: XYAxis,
  gridVisibility: boolean,
  minorGridVisibility: boolean,
): void {
  const gridOpt = axis.getOptions().grid;
  const minorGridOpt = axis.getOptions().minorGrid;

  gridOpt.visible = gridVisibility;
  if (minorGridOpt) {
    minorGridOpt.visible = minorGridVisibility;
  }
}

function hideGridsOnNonFirstValueAxisForPane(axesForPane: XYAxis[]): void {
  let axisShown = false;
  const hiddenStubAxis: XYAxis[] = [];
  const minorGridVisibility = axesForPane.some((axis) => {
    const minorGridOptions = axis.getOptions().minorGrid;
    return !!minorGridOptions?.visible;
  });
  const gridVisibility = axesForPane.some((axis) => {
    const gridOptions = axis.getOptions().grid;
    return !!gridOptions?.visible;
  });

  if (axesForPane.length > 1) {
    axesForPane.forEach((axis) => {
      const gridOpt = axis.getOptions().grid;

      if (axisShown) {
        changeVisibilityAxisGrids(axis, false, false);
      } else if (gridOpt?.visible) {
        if (axis.getTranslator().getBusinessRange().isEmpty()) {
          changeVisibilityAxisGrids(axis, false, false);
          hiddenStubAxis.push(axis);
        } else {
          axisShown = true;
          changeVisibilityAxisGrids(axis, gridVisibility, minorGridVisibility);
        }
      }
    });

    if (!axisShown && hiddenStubAxis.length) {
      changeVisibilityAxisGrids(hiddenStubAxis[0], gridVisibility, minorGridVisibility);
    }
  }
}

function findAxisOptions(
  valueAxes: XYAxis[],
  valueAxesOptions: ThemeValue[],
  axisName: string | undefined,
): ThemeValue {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let result: ThemeValue;

  for (let axInd = 0; axInd < valueAxesOptions.length; axInd += 1) {
    if (valueAxesOptions[axInd].name === axisName) {
      result = valueAxesOptions[axInd];
      result.priority = axInd;
      break;
    }
  }
  if (!result) {
    for (const valueAxis of valueAxes) {
      if (valueAxis.name === axisName) {
        result = valueAxis.getOptions();
        result.priority = valueAxis.priority;
        break;
      }
    }
  }

  return result;
}

function findAxis(
  paneName: string | undefined,
  axisName: string | undefined,
  axes: XYAxis[],
): XYAxis | undefined {
  const axisByName = axes.find((axis) => axis.name === axisName && axis.pane === paneName);

  if (axisByName) {
    return axisByName;
  }
  if (paneName) {
    return findAxis(undefined, axisName, axes);
  }
  return undefined;
}

function compareAxes(a: XYAxis, b: XYAxis): number {
  return Number(a.priority) - Number(b.priority);
}

// checks if pane with provided name exists in this panes array
function doesPaneExist(panes: Pane[], paneName: string | undefined): boolean {
  let found = false;
  _each(panes, (_, pane) => {
    if (pane.name === paneName) {
      found = true;
      return false;
    }
    return undefined;
  });
  return found;
}

// utilities used in axes rendering
function accumulate(
  field: MarginSide,
  src1: SideMargins,
  src2: SideMargins,
  auxSpacing: number,
): number {
  const val1 = src1[field] || 0;
  const val2 = src2[field] || 0;
  return val1 + val2 + (val1 && val2 ? auxSpacing : 0);
}

function pickMaxValue(val1?: number, val2?: number): number {
  return Math.max(val1 || 0, val2 || 0);
}

function pickMax(field: MarginSide, src1: SideMargins, src2: SideMargins): number {
  return pickMaxValue(src1[field], src2[field]);
}

function getAxisMargins(axis: AxisLikeElement): Bounds {
  return axis.getMargins();
}

function getHorizontalAxesMargins(
  axes: AxisLikeElement[],
  getMarginsFunc: MarginsGetter,
): AxesMargins {
  return axes.reduce<AxesMargins>((margins, axis) => {
    const axisMargins = getMarginsFunc(axis);
    const pane = String(axis.pane);
    const paneMargins = margins.panes[pane] || {};
    margins.panes[pane] = paneMargins;
    const spacing = axis.getMultipleAxesSpacing();

    paneMargins.top = accumulate('top', paneMargins, axisMargins, spacing);
    paneMargins.bottom = accumulate('bottom', paneMargins, axisMargins, spacing);
    paneMargins.left = pickMax('left', paneMargins, axisMargins);
    paneMargins.right = pickMax('right', paneMargins, axisMargins);

    margins.top = pickMax('top', paneMargins, margins);
    margins.bottom = pickMax('bottom', paneMargins, margins);
    margins.left = pickMax('left', paneMargins, margins);
    margins.right = pickMax('right', paneMargins, margins);

    if ('getOrthogonalAxis' in axis) {
      const orthogonalAxis = axis.getOrthogonalAxis() as XYAxis | undefined;
      const shouldResetPositionMargin = orthogonalAxis?.customPositionIsAvailable()
          && (
            !axis.customPositionIsBoundaryOrthogonalAxis()
          || !orthogonalAxis.customPositionEqualsToPredefined()
          );

      if (orthogonalAxis && shouldResetPositionMargin) {
        margins[orthogonalAxis.getResolvedBoundaryPosition() as MarginSide] = 0;
      }
    }

    return margins;
  }, { panes: {} });
}

function getVerticalAxesMargins(axes: AxisLikeElement[]): AxesMargins {
  return axes.reduce<AxesMargins>((margins, axis) => {
    const axisMargins = axis.getMargins();
    const pane = String(axis.pane);
    const paneMargins = margins.panes[pane] || {};
    margins.panes[pane] = paneMargins;
    const spacing = axis.getMultipleAxesSpacing();

    paneMargins.top = pickMax('top', paneMargins, axisMargins);
    paneMargins.bottom = pickMax('bottom', paneMargins, axisMargins);
    paneMargins.left = accumulate('left', paneMargins, axisMargins, spacing);
    paneMargins.right = accumulate('right', paneMargins, axisMargins, spacing);

    margins.top = pickMax('top', paneMargins, margins);
    margins.bottom = pickMax('bottom', paneMargins, margins);
    margins.left = pickMax('left', paneMargins, margins);
    margins.right = pickMax('right', paneMargins, margins);

    return margins;
  }, { panes: {} });
}

function performActionOnAxes<
  TAction extends string,
  TTarget extends { pane?: string } & Record<TAction, (...args: ThemeValue[]) => unknown>,
>(
  axes: TTarget[],
  action: TAction,
  actionArgument1?: ThemeValue,
  actionArgument2?: ThemeValue,
  actionArgument3?: ThemeValue,
): void {
  axes.forEach((axis) => {
    axis[action](
      actionArgument1?.[String(axis.pane)],
      actionArgument2?.[String(axis.pane)] || actionArgument2,
      actionArgument3,
    );
  });
}

type OriginalMarginField = `original${Capitalize<MarginSide>}`;

function shrinkCanvases(
  isRotated: boolean,
  canvases: PanesCanvases,
  sizes: Record<string, PaneSize>,
  verticalMargins: AxesMargins,
  horizontalMargins: AxesMargins,
): PanesCanvases {
  function getMargin(side: MarginSide, margins: AxesMargins, pane: string): number | undefined {
    const m: SideMargins = !(isRotated ? ['left', 'right'] : ['top', 'bottom']).includes(side) ? margins : margins.panes[pane] || {};
    return m[side];
  }

  function getMaxMargin(
    side: MarginSide,
    margins1: AxesMargins,
    margins2: AxesMargins,
    pane: string,
  ): number {
    return pickMaxValue(getMargin(side, margins1, pane), getMargin(side, margins2, pane));
  }

  const getOriginalField = (field: MarginSide): OriginalMarginField => `original${field[0].toUpperCase()}${field.slice(1)}` as OriginalMarginField;

  function shrink(
    paneCanvases: PanesCanvases,
    paneNames: string[],
    sizeField: 'width' | 'height',
    startMargin: MarginSide,
    endMargin: MarginSide,
    oppositeMargins: MarginSide[],
  ): void {
    const sortedPaneNames = paneNames.sort(
      (p1, p2) => paneCanvases[p2][startMargin] - paneCanvases[p1][startMargin],
    );
    sortedPaneNames.forEach((pane) => {
      const canvas = paneCanvases[pane];
      oppositeMargins.forEach((margin) => {
        canvas[margin] = Number(canvas[getOriginalField(margin)])
        + getMaxMargin(margin, verticalMargins, horizontalMargins, pane);
      });
    });

    const firstPane = paneCanvases[sortedPaneNames[0]];
    const initialEmptySpace = firstPane[sizeField]
    - Number(firstPane[getOriginalField(endMargin)])
    - Number(paneCanvases[String(sortedPaneNames.at(-1))][getOriginalField(startMargin)]);

    let emptySpace = sortedPaneNames.reduce((space, paneName) => {
      const maxStartMargin = getMaxMargin(
        startMargin,
        verticalMargins,
        horizontalMargins,
        paneName,
      );
      const maxEndMargin = getMaxMargin(endMargin, verticalMargins, horizontalMargins, paneName);

      return space - maxStartMargin - maxEndMargin;
    }, initialEmptySpace) - PANE_PADDING * (sortedPaneNames.length - 1);

    emptySpace -= Object.keys(sizes).reduce((prev, key) => {
      const currentHeight = !isRelativeHeightPane(sizes[key]) ? sizes[key].height : 0;
      return prev + currentHeight;
    }, 0);

    const initialOffset = firstPane[sizeField]
     - Number(firstPane[getOriginalField(endMargin)])
     - (emptySpace < 0 ? emptySpace : 0);

    sortedPaneNames.reduce((offset, pane) => {
      let currentOffset = offset;
      const canvas = paneCanvases[pane];
      const paneSize = sizes[pane];

      currentOffset -= getMaxMargin(endMargin, verticalMargins, horizontalMargins, pane);
      canvas[endMargin] = firstPane[sizeField] - currentOffset;
      currentOffset -= !isRelativeHeightPane(paneSize)
        ? paneSize.height
        : Math.floor(emptySpace * paneSize.height);
      canvas[startMargin] = currentOffset;
      currentOffset -= getMaxMargin(startMargin, verticalMargins, horizontalMargins, pane)
        + PANE_PADDING;

      return currentOffset;
    }, initialOffset);
  }

  const paneNames = Object.keys(canvases);
  if (!isRotated) {
    shrink(canvases, paneNames, 'height', 'top', 'bottom', ['left', 'right']);
  } else {
    shrink(canvases, paneNames, 'width', 'left', 'right', ['top', 'bottom']);
  }

  return canvases;
}

function drawAxesWithTicks(
  axes: XYAxis[],
  condition: boolean,
  canvases: PanesCanvases,
  panesBorderOptions?: PanesBorderOptions,
): void {
  if (condition) {
    performActionOnAxes(axes, 'createTicks', canvases);
    multiAxesSynchronizer.synchronize(axes);
  }
  performActionOnAxes(axes, 'draw', !condition && canvases, panesBorderOptions);
}

function shiftAxis(side1: MarginSide, side2: MarginSide): (axis: AxisLikeElement) => void {
  const shifts: Record<string, Bounds> = {};
  return function (axis): void {
    if (
      !axis.customPositionIsAvailable()
      || ('customPositionEqualsToPredefined' in axis && axis.customPositionEqualsToPredefined())
    ) {
      const pane = String(axis.pane);
      const shift = shifts[pane] || {
        top: 0, left: 0, bottom: 0, right: 0,
      };
      shifts[pane] = shift;
      const spacing = axis.getMultipleAxesSpacing();
      const margins = axis.getMargins();

      axis.shift(shift);

      shift[side1] = accumulate(side1, shift, margins, spacing);
      shift[side2] = accumulate(side2, shift, margins, spacing);
    } else {
      axis.shift({
        top: 0, left: 0, bottom: 0, right: 0,
      });
    }
  };
}

function getCommonSize(side: 'width' | 'height', margins: AxesMargins): number {
  let size = 0;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let paneMargins: SideMargins;

  Object.keys(margins.panes).forEach((pane) => {
    paneMargins = margins.panes[pane];
    size += side === 'height'
      ? Number(paneMargins.top) + Number(paneMargins.bottom)
      : Number(paneMargins.left) + Number(paneMargins.right);
  });

  return size;
}

function checkUsedSpace(
  sizeShortage: Size,
  side: 'width' | 'height',
  axes: AxisLikeElement[],
  getMarginFunc: (axes: AxisLikeElement[], getMarginsFunc: MarginsGetter) => AxesMargins,
): void {
  let size = 0;
  if (sizeShortage[side] > 0) {
    size = getCommonSize(side, getMarginFunc(axes, getAxisMargins));

    performActionOnAxes(axes, 'hideTitle');

    sizeShortage[side] -= size - getCommonSize(side, getMarginFunc(axes, getAxisMargins));
  }
  if (sizeShortage[side] > 0) {
    performActionOnAxes(axes, 'hideOuterElements');
  }
}

function axisAnimationEnabled(
  drawOptions: PreparedDrawOptions,
  pointsToAnimation: number[],
): boolean {
  const pointsCount = pointsToAnimation.reduce((sum, count) => sum + count, 0)
    / pointsToAnimation.length;

  return drawOptions.animate && pointsCount <= drawOptions.animationPointsLimit;
}

function collectMarkersInfoBySeries(
  allSeries: ChartSeries[],
  filteredSeries: ChartSeries[],
  argAxis: XYAxis,
): MarkersInfo {
  const series: MarkersSeriesInfo[] = [];
  const overloadedSeries: Record<number, OverloadInfo> = {};
  const argVisualRange = argAxis.visualRange();
  const argTranslator = argAxis.getTranslator();
  const argViewPortFilter = rangeDataCalculator.getViewPortFilter(argVisualRange || {});
  filteredSeries.forEach((s) => {
    const valAxis = s.getValueAxis();
    const valVisualRange = valAxis.getCanvasRange();
    const valTranslator = valAxis.getTranslator();
    const seriesIndex = allSeries.indexOf(s);
    const valViewPortFilter = rangeDataCalculator.getViewPortFilter(valVisualRange || {});

    overloadedSeries[seriesIndex] = {} as OverloadInfo;
    filteredSeries.forEach((sr) => { overloadedSeries[seriesIndex][allSeries.indexOf(sr)] = 0; });
    const seriesPoints: MarkerPoint[] = [];

    const pointsInViewport = s.getPoints().filter((p) => p.getOptions().visible
      && argViewPortFilter(p.argument)
      && (valViewPortFilter(p.getMinValue(true)) || valViewPortFilter(p.getMaxValue(true))));

    pointsInViewport.forEach((p) => {
      const tp: MarkerPoint = {
        seriesIndex,
        argument: p.argument,
        value: p.getMaxValue(true),
        size: p.bubbleSize || p.getOptions().size,
        x: undefined,
        y: undefined,
      };
      if (p.getMinValue(true) !== p.getMaxValue(true)) {
        const mp = _extend({}, tp);
        mp.value = p.getMinValue(true);
        mp.x = argTranslator.to(mp.argument, 1);
        mp.y = valTranslator.to(mp.value, 1);
        seriesPoints.push(mp);
      }
      tp.x = argTranslator.to(tp.argument, 1);
      tp.y = valTranslator.to(tp.value, 1);
      seriesPoints.push(tp);
    });

    overloadedSeries[seriesIndex].pointsCount = seriesPoints.length;
    overloadedSeries[seriesIndex].total = 0;
    overloadedSeries[seriesIndex].continuousSeries = 0;
    series.push({ name: s.name, index: seriesIndex, points: seriesPoints });
  });
  return { series, overloadedSeries };
}

const isOverlay = (
  currentPoint: OverlayCoords,
  overlayPoint: OverlayCoords,
  pointRadius: number,
): boolean => {
  const pointHitsLeftBorder = Number(overlayPoint.x) - pointRadius <= Number(currentPoint.x);
  const pointHitsRightBorder = Number(overlayPoint.x) + pointRadius >= Number(currentPoint.x);
  const pointHitsTopBorder = Number(overlayPoint.y) - pointRadius <= Number(currentPoint.y);
  const pointHitsBottomBorder = Number(overlayPoint.y) + pointRadius >= Number(currentPoint.y);
  const isPointOverlappedHorizontally = pointHitsLeftBorder && pointHitsRightBorder;
  const isPointOverlappedVertically = pointHitsTopBorder && pointHitsBottomBorder;

  return isPointOverlappedHorizontally && isPointOverlappedVertically;
};

const isPointOverlapped = (
  currentPoint: ThemeValue,
  points: OverlayCoords[],
  skipSamePointsComparing?: boolean,
): boolean => {
  const radiusPoint = currentPoint.getOptions().size / 2;

  for (const point of points) {
    const isSamePoint = !skipSamePointsComparing
      && point.x === currentPoint.x
      && point.y === currentPoint.y;

    if (!isSamePoint && isOverlay(currentPoint, point, radiusPoint)) {
      return true;
    }
  }
  return false;
};

function fastHidingPointMarkersByArea(
  canvas: Canvas,
  markersInfo: MarkersInfo,
  series: ChartSeries[],
): void {
  const area = canvas.width * canvas.height;
  const seriesPoints = markersInfo.series;

  for (let i = seriesPoints.length - 1; i >= 0; i -= 1) {
    const currentSeries = series.filter((s) => s.name === seriesPoints[i].name)[0];
    const { points } = seriesPoints[i];
    const pointSize = points.length ? points[0].size : 0;
    const pointsArea = pointSize * pointSize * points.length;
    if (currentSeries.autoHidePointMarkersEnabled() && pointsArea >= area / seriesPoints.length) {
      const { index } = seriesPoints[i];
      currentSeries.autoHidePointMarkers = true;
      seriesPoints.splice(i, 1);
      series.splice(series.indexOf(currentSeries), 1);
      markersInfo.overloadedSeries[index] = null;
    }
  }
}

/* eslint-disable max-depth -- the nested steps share the loop state */
function updateMarkersInfo(points: MarkerPoint[], overloadedSeries: OverloadedSeries): void {
  let isContinuousSeries = false;
  for (let i = 0; i < points.length - 1; i += 1) {
    const curPoint = points[i];
    const { size } = curPoint;
    if (_isDefined(curPoint.x) && _isDefined(curPoint.y)) {
      for (let j = i + 1; j < points.length; j += 1) {
        const nextPoint = points[j];
        const nextX = nextPoint?.x;
        const nextY = nextPoint?.y;

        if (!_isDefined(nextX) || Math.abs(curPoint.x - nextX) >= size) {
          isContinuousSeries = isContinuousSeries && (j !== i + 1);
          break;
        } else {
          const distance = _isDefined(nextX)
          && _isDefined(nextY)
          && Math.sqrt((curPoint.x - nextX) ** 2 + (curPoint.y - nextY) ** 2);

          if (distance && distance < size) {
            const overloadInfo = overloadedSeries[curPoint.seriesIndex] as OverloadInfo;
            overloadInfo[nextPoint.seriesIndex] += 1;
            overloadInfo.total += 1;
            if (!isContinuousSeries) {
              overloadInfo.continuousSeries += 1;
              isContinuousSeries = true;
            }
          }
        }
      }
    }
  }
}
/* eslint-enable max-depth */

// utilities used in axes rendering

/* eslint-disable @typescript-eslint/method-signature-style --
subclasses define these as methods, which property signatures reject (TS2425) */
/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
the chart narrows the axis types it inherits */
interface Chart {
  _createAxis(isArgumentAxes: boolean, options: ThemeValue, virtual?: boolean): XYAxis;
  getArgumentAxis(): XYAxis;
  getValueAxis(name?: string): XYAxis | undefined;
}
/* eslint-enable @typescript-eslint/method-signature-style */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
the chart narrows the axis types it inherits */
class Chart extends AdvancedChart {
  declare _argumentAxes: XYAxis[];

  declare _valueAxes: XYAxis[];

  _containerInitialHeight!: number;

  _crosshair?: InstanceType<typeof Crosshair> | null;

  _zoomLength!: number;

  paneAxis!: Record<string, Record<string, boolean>>;

  panesBackground!: SvgElementInstance[];

  _initCore(): void {
    this.paneAxis = {};
    super._initCore();
  }

  _init(): void {
    this._containerInitialHeight = hasWindow() ? getHeight(this._$element.get(0)) : 0;
    super._init();
  }

  _correctAxes(): void {
    this._correctValueAxes(true);
  }

  _createPanes(): Pane[] {
    let panes = this.option('panes');
    let panesNameCounter = 0;

    if (!panes || (isArray(panes) && !panes.length)) {
      panes = DEFAULT_PANES;
    }

    super._createPanes();

    let defaultPane: string = this.option('defaultPane');
    panes = _extend(true, [], isArray(panes) ? panes : [panes]);
    _each(panes, (_, pane) => {
      if (!_isDefined(pane.name)) {
        pane.name = DEFAULT_PANE_NAME + panesNameCounter;
        panesNameCounter += 1;
      }
    });

    if (_isDefined(defaultPane)) {
      if (!doesPaneExist(panes, defaultPane)) {
        this._incidentOccurred('W2101', [defaultPane]);
        defaultPane = panes[panes.length - 1].name;
      }
    } else {
      defaultPane = panes[panes.length - 1].name;
    }
    this.defaultPane = defaultPane;

    const preparedPanes: Pane[] = this._isRotated() ? panes.reverse() : panes;

    return preparedPanes;
  }

  _getAxisRenderingOptions(): { axisType: string; drawingType: string } {
    return {
      axisType: 'xyAxes', drawingType: 'linear',
    };
  }

  _prepareAxisOptions(
    typeSelector: string,
    userOptions: ThemeValue,
    rotated: boolean,
  ): { isHorizontal: boolean; containerColor: ThemeValue } {
    return {
      isHorizontal: (typeSelector === 'argumentAxis') !== rotated,
      containerColor: this._themeManager.getOptions('containerBackgroundColor'),
    };
  }

  _checkPaneName(seriesTheme: ThemeValue): boolean {
    const paneList = _map(this.panes, (pane) => pane.name);
    seriesTheme.pane = seriesTheme.pane || this.defaultPane;
    return paneList.includes(seriesTheme.pane);
  }

  _initCustomPositioningAxes(): void {
    const argumentAxis = this.getArgumentAxis();
    const valueAxisName = argumentAxis.getOptions().customPositionAxis;
    const valueAxis = this._valueAxes.find((v) => v.pane === argumentAxis.pane
      && (!valueAxisName || valueAxisName === v.name));

    this._valueAxes.forEach((v) => {
      if (argumentAxis !== v.getOrthogonalAxis()) {
        v.getOrthogonalAxis = (): XYAxis => argumentAxis;
        v.customPositionIsBoundaryOrthogonalAxis = (): boolean => argumentAxis
          .customPositionIsBoundary();
      }
    });

    if (_isDefined(valueAxis) && valueAxis !== argumentAxis.getOrthogonalAxis()) {
      argumentAxis.getOrthogonalAxis = (): XYAxis => valueAxis;
      argumentAxis.customPositionIsBoundaryOrthogonalAxis = (): boolean => this._valueAxes
        .some((v) => v.customPositionIsBoundary());
    } else if (_isDefined(argumentAxis.getOrthogonalAxis()) && !_isDefined(valueAxis)) {
      argumentAxis.getOrthogonalAxis = (): undefined => undefined;
    }
  }

  _getAllAxes(): XYAxis[] {
    return this._argumentAxes.concat(this._valueAxes);
  }

  _resetAxesAnimation(isFirstDrawing?: boolean, isHorizontal?: boolean): void {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let axes: XYAxis[];
    if (_isDefined(isHorizontal)) {
      // eslint-disable-next-line no-bitwise -- `!==` would read non-boolean options differently
      axes = Number(isHorizontal) ^ Number(this._isRotated())
        ? this._argumentAxes
        : this._valueAxes;
    } else {
      axes = this._getAllAxes();
    }
    axes.forEach((a) => { a.resetApplyingAnimation(isFirstDrawing); });
  }

  _axesBoundaryPositioning(): boolean {
    const allAxes = this._getAllAxes();
    let boundaryStateChanged = false;

    allAxes.forEach((a) => {
      if (!a.customPositionIsAvailable()) {
        return;
      }
      const prevBoundaryState = a.customPositionIsBoundary();
      a._customBoundaryPosition = a.getCustomBoundaryPosition();
      boundaryStateChanged = boundaryStateChanged
        || (prevBoundaryState !== a.customPositionIsBoundary());
    });

    return boundaryStateChanged;
  }

  _getCrosshairMargins(): Coords {
    const crosshairOptions = this._getCrosshairOptions() || {};
    const crosshairEnabled = crosshairOptions.enabled;
    const margins = getMargins();

    const horizontalLabel = _extend(
      true,
      {},
      crosshairOptions.label,
      crosshairOptions.horizontalLine.label,
    );
    const verticalLabel = _extend(
      true,
      {},
      crosshairOptions.label,
      crosshairOptions.verticalLine.label,
    );

    return {
      x:
        crosshairEnabled && crosshairOptions.horizontalLine.visible && horizontalLabel.visible
          ? margins.x
          : 0,
      y:
        crosshairEnabled && crosshairOptions.verticalLine.visible && verticalLabel.visible
          ? margins.y
          : 0,
    };
  }

  _getValueAxis(paneName: string, axisName?: string): XYAxis {
    const valueAxes = this._valueAxes;
    const valueAxisOptions = this.option('valueAxis') || {};
    const valueAxesOptions = isArray(valueAxisOptions) ? valueAxisOptions : [valueAxisOptions];
    const rotated = this._isRotated();
    const crosshairMargins = this._getCrosshairMargins();

    const valueAxisName = axisName
      || getFirstAxisNameForPane(valueAxes, paneName, this.defaultPane);

    let axis: XYAxis | undefined = findAxis(paneName, valueAxisName, valueAxes);
    if (!axis) {
      let axisOptions: ThemeValue = findAxisOptions(valueAxes, valueAxesOptions, valueAxisName);
      if (!axisOptions) {
        this._incidentOccurred('W2102', [valueAxisName]);
        axisOptions = {
          name: valueAxisName,
          priority: valueAxes.length,
        };
      }
      axis = this._createAxis(false, this._populateAxesOptions('valueAxis', axisOptions, {
        pane: paneName,
        name: valueAxisName,
        optionPath: isArray(valueAxisOptions) ? `valueAxis[${axisOptions.priority}]` : 'valueAxis',
        crosshairMargin: rotated ? crosshairMargins.y : crosshairMargins.x,
      }, rotated));
      axis.applyVisualRangeSetter(this._getVisualRangeSetter());
      valueAxes.push(axis);
    }

    axis.setPane(paneName);

    return axis;
  }

  _correctValueAxes(needHideGrids: boolean): void {
    const synchronizeMultiAxes = this._themeManager.getOptions('synchronizeMultiAxes');
    const valueAxes = this._valueAxes;
    const paneWithAxis: Record<string, boolean> = {};

    this.series.forEach((series) => {
      const axis = series.getValueAxis();
      paneWithAxis[String(axis.pane)] = true;
    });

    this.panes.forEach((pane) => {
      const paneName = pane.name;
      if (!paneWithAxis[paneName]) {
        this._getValueAxis(paneName); // creates an value axis if there is no one for pane
      }
      if (needHideGrids && synchronizeMultiAxes) {
        hideGridsOnNonFirstValueAxisForPane(valueAxes.filter((axis) => axis.pane === paneName));
      }
    });

    this._valueAxes = valueAxes.filter((axis) => {
      if (!axis.pane) {
        axis.setPane(this.defaultPane);
      }
      const paneExists = doesPaneExist(this.panes, axis.pane);
      if (!paneExists) {
        axis.dispose();
      }
      return paneExists;
    }).sort(compareAxes);

    const defaultAxis = this.getValueAxis();

    this._valueAxes.forEach((axis) => {
      const { optionPath } = axis.getOptions();
      if (optionPath) {
        const axesWithSamePath = this._valueAxes.filter(
          (a) => a.getOptions().optionPath === optionPath,
        );
        if (axesWithSamePath.length > 1) {
          if (axesWithSamePath.some((a) => a === defaultAxis)) {
            axesWithSamePath.forEach((a) => {
              if (a !== defaultAxis) {
                a.getOptions().optionPath = null;
              }
            });
          } else {
            axesWithSamePath.forEach((a, i) => {
              if (i !== 0) {
                a.getOptions().optionPath = null;
              }
            });
          }
        }
      }
    });
  }

  _getSeriesForPane(paneName: string): ChartSeries[] {
    const paneSeries: ChartSeries[] = [];
    _each(this.series, (_, oneSeries) => {
      if (oneSeries.pane === paneName) {
        paneSeries.push(oneSeries);
      }
    });
    return paneSeries;
  }

  _createPanesBorderOptions(): PanesBorderOptions {
    const commonBorderOptions = this._themeManager.getOptions('commonPaneSettings').border;
    const panesBorderOptions: PanesBorderOptions = {};
    this.panes.forEach((pane) => {
      panesBorderOptions[pane.name] = _extend(true, {}, commonBorderOptions, pane.border);
    });
    return panesBorderOptions;
  }

  _createScrollBar(): void {
    const scrollBarOptions = this._themeManager.getOptions('scrollBar') || {};
    const scrollBarGroup = this._scrollBarGroup;

    if (scrollBarOptions.visible) {
      scrollBarOptions.rotated = this._isRotated();
      this._scrollBar = (
        this._scrollBar
        || new ScrollBar(this._renderer, scrollBarGroup)
      ).update(scrollBarOptions);
    } else {
      scrollBarGroup.linkRemove();
      this._scrollBar?.dispose();
      this._scrollBar = null;
    }
  }

  _executeAppendAfterSeries(append: () => void): void {
    append();
  }

  _prepareToRender(): PanesBorderOptions {
    const panesBorderOptions = this._createPanesBorderOptions();

    this._createPanesBackground();
    this._appendAxesGroups();

    this._adjustViewport();

    return panesBorderOptions;
  }

  _adjustViewport(): void {
    const adjustOnZoom = this._themeManager.getOptions('adjustOnZoom');

    if (!adjustOnZoom) {
      return;
    }

    this._valueAxes.forEach((axis) => axis.adjust());
  }

  _recreateSizeDependentObjects(isCanvasChanged: boolean): void {
    const series = this._getVisibleSeries();
    const useAggregation = series.some((s) => s.useAggregation());
    const zoomChanged = this._isZooming();

    if (!useAggregation) {
      return;
    }

    this._argumentAxes.forEach((axis) => {
      axis.updateCanvas(this._canvas, true);
    });
    series.forEach((singleSeries) => {
      if (
        singleSeries.useAggregation()
        && (isCanvasChanged || zoomChanged || !singleSeries._useAllAggregatedPoints)
      ) {
        singleSeries.createPoints();
      }
    });
    this._processSeriesFamilies();
  }

  _isZooming(): boolean {
    const argumentAxis = this.getArgumentAxis();

    if (!argumentAxis?.getTranslator()) {
      return false;
    }

    const businessRange = argumentAxis.getTranslator().getBusinessRange();
    const zoomRange = argumentAxis.getViewport();
    let min = zoomRange ? zoomRange.min : 0;
    let max = zoomRange ? zoomRange.max : 0;

    if (businessRange.axisType === 'logarithmic') {
      min = getLog(min, Number(businessRange.base));
      max = getLog(max, Number(businessRange.base));
    }
    const viewportDistance = businessRange.axisType === DISCRETE
      ? getCategoriesInfo(businessRange.categories as ThemeValue[], min, max).categories.length
      : Math.abs(max - min);
    let precision = getPrecision(viewportDistance);
    precision = precision > 1 ? 10 ** (precision - 2) : 1;
    const zoomChanged = Math.round((this._zoomLength - viewportDistance) * precision)
        / precision
      !== 0;
    this._zoomLength = viewportDistance;

    return zoomChanged;
  }

  _handleSeriesDataUpdated(): void {
    const viewport = new Range();

    this._argumentAxes.forEach((axis) => {
      if (Array.isArray(axis._majorTicks)) {
        axis._majorTicks.forEach((tick) => tick.removeLabel && tick.removeLabel());
      }
      if (Array.isArray(axis._minorTicks)) {
        axis._minorTicks.forEach((tick) => tick.removeLabel && tick.removeLabel());
      }
    });

    this.series.forEach((s) => {
      viewport.addRange(s.getArgumentRange());
    });

    this._argumentAxes.forEach((axis) => {
      axis.updateCanvas(this._canvas, true);
      axis.setBusinessRange(viewport, this._axesReinitialized);
    });

    super._handleSeriesDataUpdated();
  }

  _isLegendInside(): boolean {
    return this._legend && this._legend.getPosition() === 'inside';
  }

  _isRotated(): boolean {
    const rotated: boolean = this._themeManager.getOptions('rotated');
    return rotated;
  }

  _getLayoutTargets(): Pane[] {
    return this.panes;
  }

  _applyClipRects(panesBorderOptions: PanesBorderOptions): void {
    this._drawPanesBorders(panesBorderOptions);
    this._createClipRectsForPanes();
    this._applyClipRectsForAxes();
    this._fillPanesBackground();
  }

  _updateLegendPosition(drawOptions: ChartDrawOptions, legendHasInsidePosition: boolean): void {
    if (drawOptions.drawLegend && this._legend && legendHasInsidePosition) {
      const { panes } = this;
      const newCanvas = _extend({}, panes[0].canvas);
      const layoutManager = new LayoutManager();

      newCanvas.right = panes[panes.length - 1].canvas.right;
      newCanvas.bottom = panes[panes.length - 1].canvas.bottom;
      layoutManager.layoutInsideLegend(
        this._legend,
        newCanvas,
      );
    }
  }

  _allowLegendInsidePosition(): boolean {
    return true;
  }

  _applyExtraSettings(series: ChartSeries): void {
    const paneIndex = this._getPaneIndex(series.pane);
    const panesClipRects = this._panesClipRects;
    const wideClipRect = panesClipRects.wide[paneIndex];
    series.setClippingParams(
      (panesClipRects.base[paneIndex] as SvgElementInstance).id,
      wideClipRect?.id,
      this._getPaneBorderVisibility(paneIndex),
    );
  }

  _updatePanesCanvases(drawOptions: ChartDrawOptions): void {
    if (!drawOptions.recreateCanvas) {
      return;
    }

    updatePanesCanvases(this.panes, this._canvas, this._isRotated());
  }

  _normalizePanesHeight(): void {
    normalizePanesHeight(this.panes);
  }

  _renderScaleBreaks(): void {
    this._valueAxes.concat(this._argumentAxes).forEach((axis) => {
      axis.drawScaleBreaks();
    });
  }

  _getArgFilter(): (value?: ThemeValue) => boolean {
    return rangeDataCalculator.getViewPortFilter(this.getArgumentAxis().visualRange() || {});
  }

  _hidePointsForSingleSeriesIfNeeded(series: ChartSeries): void {
    const seriesPoints = series.getPoints();
    let overlappedPointsCount = 0;

    for (let i = 0; i < seriesPoints.length; i += 1) {
      const currentPoint = seriesPoints[i];
      const overlappingPoints = seriesPoints.slice(i + 1);

      overlappedPointsCount += Number(isPointOverlapped(currentPoint, overlappingPoints));
      if (overlappedPointsCount > seriesPoints.length / 2) {
        series.autoHidePointMarkers = true;
        break;
      }
    }
  }

  _applyAutoHidePointMarkers(filteredSeries: ChartSeries[]): void {
    let overlappingPoints: PointInstance[] = [];

    const overlappedPointsCalculator = (
      pointsCount: number,
      currentPoint: PointInstance,
    ): number => pointsCount
      + Number(isPointOverlapped(currentPoint, overlappingPoints, true));

    for (let i = filteredSeries.length - 1; i >= 0; i -= 1) {
      const currentSeries = filteredSeries[i];

      if (currentSeries.autoHidePointMarkersEnabled()) {
        currentSeries.autoHidePointMarkers = false;
        this._hidePointsForSingleSeriesIfNeeded(currentSeries);

        if (!currentSeries.autoHidePointMarkers) {
          const seriesPoints = currentSeries.getPoints();
          const overlappingPointsCount = seriesPoints
            .reduce(
              overlappedPointsCalculator,
              0,
            );

          // eslint-disable-next-line max-depth -- the nested steps share the loop state
          if (overlappingPointsCount < seriesPoints.length) {
            overlappingPoints = overlappingPoints.concat(seriesPoints);
          } else {
            currentSeries.autoHidePointMarkers = true;
          }
        }
      }
    }
  }

  _applyPointMarkersAutoHiding(): void {
    const allSeries = this.series;

    if (!this._themeManager.getOptions('autoHidePointMarkers')) {
      allSeries.forEach((s) => { s.autoHidePointMarkers = false; });
      return;
    }

    this.panes.forEach(({ borderCoords, name }) => {
      const series = allSeries.filter((s) => s.pane === name && s.usePointsToDefineAutoHiding());
      series.forEach((singleSeries) => {
        singleSeries.prepareCoordinatesForPoints();
      });
      const argAxis = this.getArgumentAxis();
      const markersInfo = collectMarkersInfoBySeries(allSeries, series, argAxis);
      fastHidingPointMarkersByArea(borderCoords, markersInfo, series);
      if (markersInfo.series.length) {
        const argVisualRange = argAxis.visualRange();
        const argAxisIsDiscrete = argAxis.getOptions().type === DISCRETE;
        const sortingCallback = argAxisIsDiscrete
          ? (p1: MarkerPoint, p2: MarkerPoint): number => argVisualRange.categories
            .indexOf(p1.argument) - argVisualRange.categories.indexOf(p2.argument)
          : (p1: MarkerPoint, p2: MarkerPoint): number => p1.argument - p2.argument;
        let points: MarkerPoint[] = [];

        markersInfo.series.forEach((s) => { points = points.concat(s.points); });
        points.sort(sortingCallback);
        updateMarkersInfo(points, markersInfo.overloadedSeries);
        this._applyAutoHidePointMarkers(series);
      }
    });
  }

  _renderAxes(
    drawOptions: PreparedDrawOptions,
    panesBorderOptions?: PanesBorderOptions,
  ): PanesCanvases | false {
    function calculateTitlesWidth(axes: XYAxis[]): number[] {
      return axes.map((axis) => {
        if (!axis.getTitle) return 0;

        const title = axis.getTitle();
        const width: number = title ? title.bBox.width : 0;
        return width;
      });
    }
    const rotated = this._isRotated();
    const synchronizeMultiAxes = this._themeManager.getOptions('synchronizeMultiAxes');
    const scrollBar: AxisLikeElement[] = this._scrollBar ? [this._scrollBar] : [];
    const argumentAxes: AxisLikeElement[] = this._argumentAxes;
    const extendedArgAxes = this._isArgumentAxisBeforeScrollBar()
      ? argumentAxes.concat(scrollBar)
      : scrollBar.concat(this._argumentAxes);
    const verticalAxes = rotated ? this._argumentAxes : this._valueAxes;
    const verticalElements: AxisLikeElement[] = rotated ? extendedArgAxes : this._valueAxes;
    const horizontalAxes = rotated ? this._valueAxes : this._argumentAxes;
    const horizontalElements: AxisLikeElement[] = rotated ? this._valueAxes : extendedArgAxes;
    const allAxes = verticalAxes.concat(horizontalAxes);
    const allAxesElements: AxisLikeElement[] = allAxes;
    const allElements = allAxesElements.concat(scrollBar);
    const verticalAxesFirstDrawing = verticalAxes.some((v) => v.isFirstDrawing());

    this._normalizePanesHeight();
    this._updatePanesCanvases(drawOptions);

    let panesCanvases = this.panes.reduce<PanesCanvases>((canvases, pane) => {
      canvases[pane.name] = _extend({}, pane.canvas);
      return canvases;
    }, {});
    const paneSizes = this.panes.reduce<Record<string, PaneSize>>((sizes, pane) => {
      sizes[pane.name] = {
        height: pane.height,
        unit: pane.unit,
      };
      return sizes;
    }, {});
    const cleanPanesCanvases: PanesCanvases = _extend(true, {}, panesCanvases);

    this._initCustomPositioningAxes();
    const needCustomAdjustAxes = this._axesBoundaryPositioning();

    if (!drawOptions.adjustAxes && !needCustomAdjustAxes) {
      drawAxesWithTicks(
        verticalAxes,
        !rotated && synchronizeMultiAxes,
        panesCanvases,
        panesBorderOptions,
      );
      drawAxesWithTicks(
        horizontalAxes,
        rotated && synchronizeMultiAxes,
        panesCanvases,
        panesBorderOptions,
      );
      performActionOnAxes(allAxes, 'prepareAnimation');
      this._renderScaleBreaks();
      horizontalAxes.forEach((a) => a.resolveOverlappingForCustomPositioning(verticalAxes));
      verticalAxes.forEach((a) => a.resolveOverlappingForCustomPositioning(horizontalAxes));
      return false;
    }
    if (needCustomAdjustAxes) {
      allAxes.forEach((a) => a.customPositionIsAvailable() && a.shift({
        top: 0, left: 0, bottom: 0, right: 0,
      }));
    }

    if (this._scrollBar) {
      this._scrollBar.setPane(this.panes);
    }

    let vAxesMargins: AxesMargins = { panes: {}, left: 0, right: 0 };
    let hAxesMargins = getHorizontalAxesMargins(
      horizontalElements,
      (axis) => axis.estimateMargins(panesCanvases[String(axis.pane)]),
    );
    panesCanvases = shrinkCanvases(rotated, panesCanvases, paneSizes, vAxesMargins, hAxesMargins);

    const drawAxesAndSetCanvases = (isHorizontal: boolean): void => {
      const axes = isHorizontal ? horizontalAxes : verticalAxes;
      const condition = (isHorizontal ? rotated : !rotated) && synchronizeMultiAxes;
      drawAxesWithTicks(axes, condition, panesCanvases, panesBorderOptions);
      if (isHorizontal) {
        hAxesMargins = getHorizontalAxesMargins(horizontalElements, getAxisMargins);
      } else {
        vAxesMargins = getVerticalAxesMargins(verticalElements);
      }
      panesCanvases = shrinkCanvases(rotated, panesCanvases, paneSizes, vAxesMargins, hAxesMargins);
    };

    drawAxesAndSetCanvases(false);
    drawAxesAndSetCanvases(true);
    if (!this._changesApplying && this._estimateTickIntervals(verticalAxes, panesCanvases)) {
      drawAxesAndSetCanvases(false);
    }

    let oldTitlesWidth = calculateTitlesWidth(verticalAxes);

    const visibleSeries = this._getVisibleSeries();
    const pointsToAnimation = this._getPointsToAnimation(visibleSeries);
    const axesIsAnimated = axisAnimationEnabled(drawOptions, pointsToAnimation);

    performActionOnAxes(allElements, 'updateSize', panesCanvases, axesIsAnimated);

    horizontalElements.forEach(shiftAxis('top', 'bottom'));
    verticalElements.forEach(shiftAxis('left', 'right'));

    this._renderScaleBreaks();

    this.panes.forEach((pane) => {
      _extend(pane.canvas, panesCanvases[pane.name]);
    });

    this._valueAxes.forEach((axis) => {
      axis.setInitRange();
    });

    verticalAxes.forEach((axis, i) => {
      if (axis.hasWrap?.()) {
        const title = axis.getTitle();
        const newTitleWidth = title ? title.bBox.width : 0;
        const offset = newTitleWidth - oldTitlesWidth[i];
        if (axis.getOptions().position === 'right') {
          vAxesMargins.right = Number(vAxesMargins.right) + offset;
        } else {
          vAxesMargins.left = Number(vAxesMargins.left) + offset;
          this.panes.forEach(({ name }) => {
            vAxesMargins.panes[name].left = Number(vAxesMargins.panes[name].left) + offset;
          });
        }

        panesCanvases = shrinkCanvases(
          rotated,
          panesCanvases,
          paneSizes,
          vAxesMargins,
          hAxesMargins,
        );

        performActionOnAxes(allElements, 'updateSize', panesCanvases, false, false);
        oldTitlesWidth = calculateTitlesWidth(verticalAxes);
      }
    });

    if (
      verticalAxes.some(
        (v) => v.customPositionIsAvailable() && v.getCustomPosition() !== v._axisPosition,
      )
    ) {
      if (axesIsAnimated) {
        this._resetAxesAnimation(verticalAxesFirstDrawing, false);
      }
      performActionOnAxes(verticalAxes, 'updateSize', panesCanvases, axesIsAnimated);
    }

    horizontalAxes.forEach((a) => a.resolveOverlappingForCustomPositioning(verticalAxes));
    verticalAxes.forEach((a) => a.resolveOverlappingForCustomPositioning(horizontalAxes));

    return cleanPanesCanvases;
  }

  _getExtraTemplatesItems(): ThemeValue {
    const allAxes = (this._argumentAxes || []).concat(this._valueAxes || []);

    const elements = this._collectTemplatesFromItems(allAxes);

    return {
      items: elements.items,
      groups: elements.groups,
      launchRequest(): void {
        allAxes.forEach((a) => {
          a.setRenderedState(true);
        });
      },
      doneRequest(): void {
        allAxes.forEach((a) => {
          a.setRenderedState(false);
        });
      },
    };
  }

  _estimateTickIntervals(axes: XYAxis[], canvases: PanesCanvases): boolean {
    return axes.some((axis) => axis.estimateTickInterval(canvases[String(axis.pane)]));
  }

  checkForMoreSpaceForPanesCanvas(): Size | false {
    const rotated = this._isRotated();
    const panesAreCustomSized = this.panes.filter((p) => p.unit).length === this.panes.length;
    let needSpace: Size | false = false;

    if (panesAreCustomSized) {
      let needHorizontalSpace = 0;
      let needVerticalSpace = 0;

      if (rotated) {
        const argAxisRightMargin = this.getArgumentAxis().getMargins().right;
        const rightPanesIndent = Math.min(...this.panes.map((p) => p.canvas.right));
        needHorizontalSpace = this._canvas.right + argAxisRightMargin - rightPanesIndent;
      } else {
        const argAxisBottomMargin = this.getArgumentAxis().getMargins().bottom;
        const bottomPanesIndent = Math.min(...this.panes.map((p) => p.canvas.bottom));
        needVerticalSpace = this._canvas.bottom + argAxisBottomMargin - bottomPanesIndent;
      }

      needSpace = needHorizontalSpace > 0 || needVerticalSpace > 0
        ? { width: needHorizontalSpace, height: needVerticalSpace }
        : false;

      if (needVerticalSpace !== 0) {
        const realSize = this.getSize();
        const customSize = this.option('size');
        const container = this._$element[0];
        const containerHasStyledHeight = !!parseInt(container.style.height, 10)
        || this._containerInitialHeight !== 0;

        if (!rotated && !customSize?.height && !containerHasStyledHeight) {
          this._forceResize(realSize.width, realSize.height + needVerticalSpace);
          needSpace = false;
        }
      }
    } else {
      needSpace = this.layoutManager.needMoreSpaceForPanesCanvas(
        this._getLayoutTargets(),
        rotated,
        (pane) => ({ width: rotated && !!pane.unit, height: !rotated && !!pane.unit }),
      );
    }

    return needSpace;
  }

  _forceResize(width: number, height: number): void {
    this._renderer.resize(width, height);
    this._updateSize(true);
    this._setContentSize();
    this._preserveOriginalCanvas();
    this._updateCanvasClipRect(this._canvas);
  }

  _shrinkAxes(sizeShortage?: Size, panesCanvases?: PanesCanvases): void {
    if (!sizeShortage || !panesCanvases) {
      return;
    }
    this._renderer.stopAllAnimations(true);
    const rotated = this._isRotated();
    const scrollBar: AxisLikeElement[] = this._scrollBar ? [this._scrollBar] : [];
    const argumentAxes: AxisLikeElement[] = this._argumentAxes;
    const extendedArgAxes = this._isArgumentAxisBeforeScrollBar()
      ? argumentAxes.concat(scrollBar)
      : scrollBar.concat(this._argumentAxes);
    const verticalAxes: AxisLikeElement[] = rotated ? extendedArgAxes : this._valueAxes;
    const horizontalAxes: AxisLikeElement[] = rotated ? this._valueAxes : extendedArgAxes;
    const allAxes = verticalAxes.concat(horizontalAxes);

    if (sizeShortage.width || sizeShortage.height) {
      checkUsedSpace(sizeShortage, 'height', horizontalAxes, getHorizontalAxesMargins);
      checkUsedSpace(sizeShortage, 'width', verticalAxes, getVerticalAxesMargins);

      performActionOnAxes(allAxes, 'updateSize', panesCanvases);

      const paneSizes = this.panes.reduce<Record<string, PaneSize>>((sizes, pane) => {
        sizes[pane.name] = {
          height: pane.height,
          unit: pane.unit,
        };
        return sizes;
      }, {});

      const shrunkCanvases = shrinkCanvases(
        rotated,
        panesCanvases,
        paneSizes,
        getVerticalAxesMargins(verticalAxes),
        getHorizontalAxesMargins(horizontalAxes, getAxisMargins),
      );
      performActionOnAxes(allAxes, 'updateSize', shrunkCanvases);
      horizontalAxes.forEach(shiftAxis('top', 'bottom'));
      verticalAxes.forEach(shiftAxis('left', 'right'));

      this.panes.forEach((pane) => { _extend(pane.canvas, shrunkCanvases[pane.name]); });
    }
  }

  _isArgumentAxisBeforeScrollBar(): boolean {
    const argumentAxis = this.getArgumentAxis();

    if (this._scrollBar) {
      const argAxisPosition = argumentAxis.getResolvedBoundaryPosition();
      const argAxisLabelPosition = argumentAxis.getOptions().label?.position;
      const scrollBarPosition = this._scrollBar.getOptions().position;

      return argumentAxis.hasNonBoundaryPosition()
      || (scrollBarPosition === argAxisPosition
       && argAxisLabelPosition !== scrollBarPosition);
    }

    return false;
  }

  _getPanesParameters(): CrosshairPane[] {
    const { panes } = this;
    const params: CrosshairPane[] = [];
    for (let i = 0; i < panes.length; i += 1) {
      if (this._getPaneBorderVisibility(i)) {
        params.push({
          coords: panes[i].borderCoords,
          clipRect: this._panesClipRects.fixed[i] as SvgElementInstance,
        });
      }
    }
    return params;
  }

  _createCrosshairCursor(): void {
    const options = this._themeManager.getOptions('crosshair') || {};
    const argumentAxis = this.getArgumentAxis();
    const axes = this._isRotated()
      ? [this._valueAxes, [argumentAxis]]
      : [[argumentAxis], this._valueAxes];
    const parameters = { canvas: this._getCommonCanvas(), panes: this._getPanesParameters(), axes };

    if (!options?.enabled) {
      return;
    }
    if (this._crosshair) {
      this._crosshair.update(options, parameters);
    } else {
      this._crosshair = new Crosshair(
        this._renderer,
        options,
        parameters,
        this._crosshairCursorGroup,
      );
    }
    this._crosshair.render();
  }

  _getCommonCanvas(): ThemeValue {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
    let commonCanvas;
    const { panes } = this;

    for (const pane of panes) {
      const { canvas } = pane;
      if (!commonCanvas) { // TODO
        commonCanvas = _extend({}, canvas);
      } else {
        commonCanvas.right = canvas.right;
        commonCanvas.bottom = canvas.bottom;
      }
    }
    return commonCanvas;
  }

  _createPanesBackground(): void {
    const defaultBackgroundColor = this._themeManager.getOptions('commonPaneSettings').backgroundColor;
    const renderer = this._renderer;
    const rects = [];
    this._panesBackgroundGroup.clear();

    for (const pane of this.panes) {
      const backgroundColor = pane.backgroundColor || defaultBackgroundColor;
      if (!backgroundColor || backgroundColor === 'none') {
        rects.push(null as never);
      } else {
        const rect = renderer.rect(0, 0, 0, 0).attr({
          fill: extractColor(backgroundColor),
          'stroke-width': 0,
        }).append(this._panesBackgroundGroup);
        rects.push(rect as never);
      }
    }
    this.panesBackground = rects;
  }

  _fillPanesBackground(): void {
    _each(this.panes, (i, pane) => {
      const bc = pane.borderCoords;

      if (this.panesBackground[i] !== null) {
        this.panesBackground[i].attr({
          x: bc.left, y: bc.top, width: bc.width, height: bc.height,
        });
      }
    });
  }

  _calcPaneBorderCoords(pane: ThemeValue): void {
    const { canvas } = pane;
    const bc = pane.borderCoords || {};
    pane.borderCoords = bc;

    bc.left = canvas.left;
    bc.top = canvas.top;
    bc.right = canvas.width - canvas.right;
    bc.bottom = canvas.height - canvas.bottom;
    bc.width = Math.max(bc.right - bc.left, 0);
    bc.height = Math.max(bc.bottom - bc.top, 0);
  }

  _drawPanesBorders(panesBorderOptions: ThemeValue): void {
    this._panesBorderGroup.linkRemove().clear();

    _each(this.panes, (i, pane) => {
      const borderOptions = panesBorderOptions[pane.name];
      const attr = {
        fill: 'none',
        stroke: borderOptions.color,
        'stroke-opacity': borderOptions.opacity,
        'stroke-width': borderOptions.width,
        dashStyle: borderOptions.dashStyle,
        'stroke-linecap': 'square',
      };

      this._calcPaneBorderCoords(pane);

      if (!borderOptions.visible) {
        return;
      }
      const bc = pane.borderCoords;

      const segmentRectParams = prepareSegmentRectPoints(
        bc.left,
        bc.top,
        bc.width,
        bc.height,
        borderOptions,
      );
      this._renderer
        .path(segmentRectParams.points, segmentRectParams.pathType)
        .attr(attr)
        .append(this._panesBorderGroup);
    });

    this._panesBorderGroup.linkAppend();
  }

  _createClipRect(
    clipArray: ThemeValue,
    index: number,
    left: ThemeValue,
    top: ThemeValue,
    width: ThemeValue,
    height: ThemeValue,
  ): void {
    let clipRect = clipArray[index];

    if (!clipRect) {
      clipRect = this._renderer.clipRect(left, top, width, height);
      clipArray[index] = clipRect;
    } else {
      clipRect.attr({
        x: left, y: top, width, height,
      });
    }
  }

  _createClipRectsForPanes(): void {
    const canvas = this._canvas;

    _each(this.panes, (i, pane) => {
      let needWideClipRect = false;
      const bc = pane.borderCoords;
      let { left } = bc;
      let { top } = bc;
      let { width } = bc;
      let { height } = bc;
      const panesClipRects = this._panesClipRects;

      this._createClipRect(panesClipRects.fixed, i, left, top, width, height);
      this._createClipRect(panesClipRects.base, i, left, top, width, height);

      _each(this.series, (_, series) => {
        if (
          series.pane === pane.name
          && (series.isFinancialSeries() || series.areErrorBarsVisible())
        ) {
          needWideClipRect = true;
        }
      });

      if (needWideClipRect) {
        if (this._isRotated()) {
          top = 0;
          height = canvas.height;
        } else {
          left = 0;
          width = canvas.width;
        }
        this._createClipRect(panesClipRects.wide, i, left, top, width, height);
      } else {
        panesClipRects.wide[i] = null;
      }
    });
  }

  _applyClipRectsForAxes(): void {
    const axes = this._getAllAxes();
    const chartCanvasClipRectID = this._getCanvasClipRectID();

    for (const axis of axes) {
      const elementsClipRectID = this._getElementsClipRectID(axis.pane);
      axis.applyClipRects(elementsClipRectID, chartCanvasClipRectID);
    }
  }

  _getPaneBorderVisibility(paneIndex: number): ThemeValue {
    const commonPaneBorderVisible = this._themeManager.getOptions('commonPaneSettings').border.visible as boolean;
    const pane = this.panes[paneIndex];
    const paneVisibility = pane?.border?.visible as boolean;

    /* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing --
       `??` would also replace null */
    return paneVisibility === undefined ? commonPaneBorderVisible : paneVisibility;
  }

  _getCanvasForPane(paneName: string): ThemeValue {
    return this.panes.find((pane) => pane.name === paneName)?.canvas;
  }

  _getTrackerSettings(): ThemeValue {
    return _extend(super._getTrackerSettings(), {
      chart: this,
      rotated: this._isRotated(),
      crosshair: this._getCrosshairOptions().enabled ? this._crosshair : null,
      stickyHovering: this._themeManager.getOptions('stickyHovering'),
    });
  }

  _resolveLabelOverlappingStack(): void {
    const isRotated = this._isRotated();
    const shiftDirection = isRotated
      ? (box: BBox, length: number): Coords => ({ x: box.x - length, y: box.y })
      : (box: BBox, length: number): Coords => ({ x: box.x, y: box.y - length });

    const processor = (a, b): number => {
      const coordPosition = isRotated ? 1 : 0;
      const figureCenter1 = a.labels[0].getFigureCenter()[coordPosition];
      const figureCenter12 = b.labels[0].getFigureCenter()[coordPosition];
      if (figureCenter1 - figureCenter12 === 0) {
        const translator = a.labels[0]
          .getPoint()
          .series.getValueAxis()
          .getTranslator();
        const direction = translator.isInverted()
          ? -1
          : 1;
        return (a.value() - b.value()) * direction;
      }
      return 0;
    };

    _each(this._getStackPoints(), (_, stacks) => {
      _each(stacks, (stackName, points) => {
        const isInverted = points[0].series.getValueAxis().getOptions().inverted;
        overlapping.resolveLabelOverlappingInOneDirection(
          points,
          this._getCommonCanvas(),
          isRotated,
          isInverted,
          shiftDirection,
          processor,
        );
      });
    });
  }

  _getStackPoints(): ThemeValue {
    const stackPoints = {};
    const visibleSeries = this._getVisibleSeries();

    _each(visibleSeries, (_, singleSeries) => {
      const points = singleSeries.getPoints();
      const stackName = singleSeries.getStackName() || null;

      _each(points, (pointIndex, point) => {
        const { argument } = point;

        if (!stackPoints[argument]) {
          stackPoints[argument] = {};
        }
        if (!stackPoints[argument][stackName]) {
          stackPoints[argument][stackName] = [];
        }
        stackPoints[argument][stackName].push(point);
      });
    });

    return stackPoints;
  }

  _getCrosshairOptions(): ThemeValue {
    return this._getOption('crosshair');
  }

  // API

  zoomArgument(min: ThemeValue, max: ThemeValue): void {
    if (!this._initialized || (!_isDefined(min) && !_isDefined(max))) {
      return;
    }

    this.getArgumentAxis().visualRange([min, max]);
  }

  resetVisualRange(): void {
    const axes = this._argumentAxes;
    const nonVirtualArgumentAxis = this.getArgumentAxis();

    axes.forEach((axis) => {
      axis.resetVisualRange(nonVirtualArgumentAxis !== axis);
      this._applyCustomVisualRangeOption(axis);
    });
    super.resetVisualRange();
  }

  // T218011 for dashboards

  getVisibleArgumentBounds(): { minVisible: ThemeValue; maxVisible: ThemeValue } {
    const translator = this._argumentAxes[0].getTranslator();
    const range = translator.getBusinessRange();
    const isDiscrete = range.axisType === DISCRETE;
    const categories = range.categories as ThemeValue[];

    return {
      minVisible: isDiscrete ? range.minVisible || categories[0] : range.minVisible,
      maxVisible: isDiscrete
        ? range.maxVisible || categories[categories.length - 1]
        : range.maxVisible,
    };
  }

  _getAxesForScaling(): ThemeValue {
    return [this.getArgumentAxis()].concat(this._valueAxes);
  }

  _applyVisualRangeByVirtualAxes(axis: ThemeValue, range: ThemeValue): ThemeValue {
    if (axis.isArgumentAxis) {
      if (axis !== this.getArgumentAxis()) {
        return true;
      }
      this._argumentAxes
        .filter((a) => a !== axis)
        .forEach((a) => a.visualRange(range, { start: true, end: true }));
    }
    return false;
  }

  _raiseZoomEndHandlers(): void {
    this._argumentAxes.forEach((axis) => axis.handleZoomEnd());
    super._raiseZoomEndHandlers();
  }

  _setOptionsByReference(): void {
    super._setOptionsByReference();

    _extend(this._optionsByReference, {
      'argumentAxis.visualRange': true,
    });
  }

  option(...params: ThemeValue[]): ThemeValue {
    const option = super.option(...params);
    const valueAxis = this._options.silent('valueAxis');

    if (type(valueAxis) === 'array') {
      for (let i = 0; i < valueAxis.length; i += 1) {
        const optionPath = `valueAxis[${i}].visualRange`;
        this._optionsByReference[optionPath] = true;
      }
    }

    return option;
  }

  _notifyVisualRange(): void {
    const argAxis = this._argumentAxes[0];
    const argumentVisualRange = convertVisualRangeObject(argAxis.visualRange(), !isArray(this.option('argumentAxis.visualRange')));

    if (!argAxis.skipEventRising || !rangesAreEqual(argumentVisualRange, this.option('argumentAxis.visualRange'))) {
      this.option('argumentAxis.visualRange', argumentVisualRange);
    } else {
      argAxis.skipEventRising = null;
    }

    super._notifyVisualRange();
  }
}

setupWidgetPrototype(Chart, {
  _themeSection: 'chart',

  _fontFields: ['crosshair.label.font'],

  _getExtraOptions: noop,
});
Chart.addPlugin(shutterZoom);
Chart.addPlugin(zoomAndPan);
Chart.addPlugin(plugins.core);
Chart.addPlugin(plugins.chart);

registerComponent('dxChart', Chart);
export default Chart;
