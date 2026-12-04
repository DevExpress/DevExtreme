import trackerModule from '@js/viz/chart_components/tracker';
import { grep, noop } from '@ts/core/utils/common';
import { paintedColor } from '@ts/core/utils/css_variables';
import { extend } from '@ts/core/utils/extend';
import { reverseEach as _reverseEach } from '@ts/core/utils/iterator';
import { isDefined as _isDefined, isFunction } from '@ts/core/utils/type';
import eventsEngine from '@ts/events/core/events_engine';
import { isPointerEvent, isTouchEvent } from '@ts/events/utils/index';
import type { AxisInstance, ConstantLinesContainer } from '@ts/viz/axes/base_axis';
import { LayoutManager } from '@ts/viz/chart_components/layout_manager';
import type { ScrollBar } from '@ts/viz/chart_components/scroll_bar';
import type { ChartTracker, PieTracker } from '@ts/viz/chart_components/tracker';
import { ThemeManager } from '@ts/viz/components/chart_theme_manager';
import type { GroupsData } from '@ts/viz/components/data_validator';
import { validateData } from '@ts/viz/components/data_validator';
import type { LegendDataItem } from '@ts/viz/components/legend';
import { Legend } from '@ts/viz/components/legend';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
// PLUGINS_SECTION
import type { DataSourcePluginMembers } from '@ts/viz/core/data_source';
import { plugin as dataSourcePlugin } from '@ts/viz/core/data_source';
import { plugin as exportPlugin } from '@ts/viz/core/export';
import { setupWidgetPrototype } from '@ts/viz/core/helpers';
import { plugin as loadingIndicatorPlugin } from '@ts/viz/core/loading_indicator';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { SeriesFamily } from '@ts/viz/core/series_family';
import type { Title } from '@ts/viz/core/title';
import { plugin as titlePlugin } from '@ts/viz/core/title';
import type { TooltipPluginMembers } from '@ts/viz/core/tooltip';
import { plugin as tooltipPlugin } from '@ts/viz/core/tooltip';
import type {
  BBox, Canvas, Coords, Size,
} from '@ts/viz/core/types';
import { map as _map, processSeriesTemplate, setCanvasValues as _setCanvasValues } from '@ts/viz/core/utils';
import type {
  LegendCallback, SeriesInstance, SeriesModes, SeriesSettings, WidgetSeries,
} from '@ts/viz/series/base_series';
import { Series } from '@ts/viz/series/base_series';
import type {
  PiePoint, PointInstance, PointLabel, WidgetPoint,
} from '@ts/viz/series/points/base_point';
import type { LabelRect } from '@ts/viz/series/points/label';
import type { PaneBorderOptions } from '@ts/viz/utils';

import BaseWidget from '../core/base_widget';
import type { RollingStockLabel } from './rolling_stock';
import { RollingStock } from './rolling_stock';

type ThemeManagerInstance = InstanceType<typeof ThemeManager>;

export type PanesBorderOptions = Record<string, PaneBorderOptions>;

export interface ChartDrawOptions {
  force?: boolean;
  adjustAxes?: boolean;
  drawLegend?: boolean;
  drawTitle?: boolean;
  animate?: boolean;
  animationPointsLimit?: number;
  recreateCanvas?: boolean;
  hideLayoutLabels?: boolean;
  isResize?: boolean;
  sizeGroupLayout?: object;
}

export type PreparedDrawOptions = ChartDrawOptions & {
  force: boolean;
  adjustAxes: boolean;
  drawLegend: boolean;
  drawTitle: boolean;
  animate: boolean;
  animationPointsLimit: number;
};

export interface ChartConstantLinesGroup extends ConstantLinesContainer {
  dispose: (this: ChartConstantLinesGroup) => void;
  linkOff: (this: ChartConstantLinesGroup) => void;
  clear: (this: ChartConstantLinesGroup) => void;
  linkAppend: (this: ChartConstantLinesGroup) => void;
}

export interface LayoutTarget {
  canvas: Canvas;
}

type ValueFilter = (value?: ThemeValue) => boolean;

export interface AdaptiveLayoutOptions {
  width: number;
  height: number;
  keepLabels: boolean;
}

export interface LegendTarget {
  legendData: LegendDataItem;
  getLegendStyles: ThemeValue;
  visible: boolean;
}

interface SeriesBasis {
  series?: WidgetSeries;
  options: ThemeValue;
}

interface TrackerCanvas {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

type SortingMethodParams = (a: RollingStock, b: RollingStock) => number;

type ShiftFunction = (bBox: BBox, shiftLength: number) => Coords;

interface StubCanvas {
  start: number;
  end: number;
}

interface SmallestRollingStock {
  value: number | string | Date;
  rollingStock?: RollingStock;
  index?: number;
}

const { isArray } = Array;

const REINIT_REFRESH_ACTION = '_reinit';
const REINIT_DATA_SOURCE_REFRESH_ACTION = '_updateDataSource';
const DATA_INIT_REFRESH_ACTION = '_dataInit';
const FORCE_RENDER_REFRESH_ACTION = '_forceRender';
const RESIZE_REFRESH_ACTION = '_resize';
const ACTIONS_BY_PRIORITY: (string | null)[] = [
  REINIT_REFRESH_ACTION,
  REINIT_DATA_SOURCE_REFRESH_ACTION,
  DATA_INIT_REFRESH_ACTION,
  FORCE_RENDER_REFRESH_ACTION,
  RESIZE_REFRESH_ACTION,
];
const DEFAULT_OPACITY = 0.3;

function acceptAllFilter(): () => boolean {
  return () => true;
}

const REFRESH_SERIES_DATA_INIT_ACTION_OPTIONS = [
  'series',
  'commonSeriesSettings',
  'dataPrepareSettings',
  'seriesSelectionMode',
  'pointSelectionMode',
  'synchronizeMultiAxes',
  'resolveLabelsOverlapping',
];

const REFRESH_SERIES_FAMILIES_ACTION_OPTIONS = [
  'minBubbleSize',
  'maxBubbleSize',
  'barGroupPadding',
  'barGroupWidth',
  'negativesAsZeroes',
  'negativesAsZeros', // misspelling case
];

const FORCE_RENDER_REFRESH_ACTION_OPTIONS = [
  'adaptiveLayout',
  'crosshair',
  'resolveLabelOverlapping',
  'adjustOnZoom',
  'stickyHovering',
];

const FONT = 'font';

function findAndKillSmallValue(rollingStocks: (RollingStock | null)[]): number {
  const smallestObject = rollingStocks.reduce<SmallestRollingStock>((prev, rollingStock, index) => {
    if (!rollingStock) return prev;
    const value = rollingStock.value();
    return value < prev.value ? {
      value,
      rollingStock,
      index,
    } : prev;
  }, {
    rollingStock: undefined,
    value: Infinity,
    index: undefined,
  });

  const { rollingStock, index } = smallestObject as Required<SmallestRollingStock>;
  rollingStock.getLabels()[0].draw(false);
  const { width } = rollingStock.getBoundingRect();
  rollingStocks[index] = null;

  return width;
}

function checkHeightRollingStock(rollingStocks: RollingStock[], stubCanvas: StubCanvas): void {
  const canvasSize = stubCanvas.end - stubCanvas.start;
  let size = 0;
  rollingStocks.forEach((rollingStock) => {
    size += rollingStock.getBoundingRect().width;
  });

  while (canvasSize < size) {
    size -= findAndKillSmallValue(rollingStocks);
  }
}

function checkStacksOverlapping(
  firstRolling: RollingStock | null,
  secondRolling: RollingStock | null,
  inTwoSides?: boolean,
): boolean | undefined {
  if (!firstRolling || !secondRolling) return undefined;
  const firstRect = firstRolling.getBoundingRect();
  const secondRect = secondRolling.getBoundingRect();
  const oppositeOverlapping = inTwoSides
    ? (firstRect.oppositeStart <= secondRect.oppositeStart
        && firstRect.oppositeEnd > secondRect.oppositeStart)
      || (secondRect.oppositeStart <= firstRect.oppositeStart
        && secondRect.oppositeEnd > firstRect.oppositeStart)
    : true;

  return firstRect.end > secondRect.start && oppositeOverlapping;
}

function checkStackOverlap(rollingStocks: (RollingStock | null)[]): boolean {
  let overlap = false;

  for (let i = 0, iLength = rollingStocks.length - 1; i < iLength; i += 1) {
    for (let j = i + 1, jLength = rollingStocks.length; j < jLength; j += 1) {
      if (i !== j && checkStacksOverlapping(rollingStocks[i], rollingStocks[j], true)) {
        overlap = true;
        break;
      }
    }
    if (overlap) break;
  }
  return overlap;
}

function sortRollingStocksByValue(rollingStocks: RollingStock[]): RollingStock[] {
  const positiveRollingStocks: RollingStock[] = [];
  const negativeRollingStocks: RollingStock[] = [];

  rollingStocks.forEach((stock) => {
    if (Number(stock.value()) > 0) {
      positiveRollingStocks.push(stock);
    } else {
      negativeRollingStocks.unshift(stock);
    }
  });

  return positiveRollingStocks.concat(negativeRollingStocks);
}

function prepareOverlapStacks(rollingStocks: (RollingStock | null)[]): void {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
  let root: RollingStock | null | undefined;

  for (let i = 0; i < rollingStocks.length - 1; i += 1) {
    const currentRollingStock = root || rollingStocks[i];
    const nextRollingStock = rollingStocks[i + 1];
    if (
      currentRollingStock
      && nextRollingStock
      && checkStacksOverlapping(currentRollingStock, nextRollingStock)
    ) {
      currentRollingStock.toChain(nextRollingStock);
      rollingStocks[i + 1] = null;
      root = currentRollingStock;
    } else {
      root = rollingStocks[i + 1] || currentRollingStock;
    }
  }
}

function rollingStocksIsOut(rollingStock: RollingStock, canvas: StubCanvas): boolean {
  return rollingStock.getBoundingRect().end > canvas.end;
}

function moveRollingStock(rollingStocks: (RollingStock | null)[], canvas: StubCanvas): void {
  for (let i = 0; i < rollingStocks.length; i += 1) {
    const currentRollingStock = rollingStocks[i];
    let shouldSetCanvas = true;

    if (currentRollingStock !== null && rollingStocksIsOut(currentRollingStock, canvas)) {
      const currentBBox = currentRollingStock.getBoundingRect();
      const nextRollingStock = rollingStocks
        .slice(i + 1)
        .find((stock) => stock
          && stock.getBoundingRect().end > currentBBox.start - (currentBBox.end - canvas.end));

      if (nextRollingStock) {
        nextRollingStock.toChain(currentRollingStock);
        shouldSetCanvas = false;
      }
    }
    if (shouldSetCanvas) {
      currentRollingStock?.setRollingStockInCanvas(canvas);
    }
  }
}

function resolveLabelOverlappingInOneDirection(
  points: (PointInstance | PiePoint | null | undefined)[],
  canvas: Canvas,
  isRotated: boolean,
  isInverted: boolean,
  shiftFunction: ShiftFunction,
  customSorting: SortingMethodParams = () => 0,
): boolean {
  const rollingStocks: RollingStock[] = [];
  const stubCanvas: StubCanvas = {
    start: isRotated ? canvas.left : canvas.top,
    end: isRotated ? canvas.width - canvas.right : canvas.height - canvas.bottom,
  };
  let hasStackedSeries = false;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let sortRollingStocks: RollingStock[];

  points.forEach((p) => {
    if (!p) return;

    hasStackedSeries = hasStackedSeries
      || p.series.isStackedSeries()
      || p.series.isFullStackedSeries();
    p.getLabels().forEach((l) => {
      if (l.isVisible()) {
        rollingStocks.push(new RollingStock(l as RollingStockLabel, isRotated, shiftFunction));
      }
    });
  });

  if (hasStackedSeries) {
    // eslint-disable-next-line no-bitwise -- `!==` would read non-boolean options differently
    if (Number(!isRotated) ^ Number(isInverted)) {
      rollingStocks.reverse();
    }

    sortRollingStocks = isInverted ? rollingStocks : sortRollingStocksByValue(rollingStocks);
  } else {
    const rollingStocksTmp = rollingStocks.slice();
    sortRollingStocks = rollingStocks.sort((a, b) => customSorting(a, b)
      || (a.getInitialPosition() - b.getInitialPosition())
      || (rollingStocksTmp.indexOf(a) - rollingStocksTmp.indexOf(b)));
  }

  if (!checkStackOverlap(sortRollingStocks)) return false;
  checkHeightRollingStock(sortRollingStocks, stubCanvas);

  prepareOverlapStacks(sortRollingStocks);

  sortRollingStocks.reverse();
  moveRollingStock(sortRollingStocks, stubCanvas);
  return true;
}

function getLegendFields(
  name: string,
): { nameField: string; colorField: string; indexField: string } {
  return {
    nameField: `${name}Name`,
    colorField: `${name}Color`,
    indexField: `${name}Index`,
  };
}

function getLegendSettings(
  legendDataField: string,
  element: Element,
): { getFormatObject: (data: LegendDataItem) => Record<string, ThemeValue>; textField: string } {
  const formatObjectFields = getLegendFields(legendDataField);
  return {
    getFormatObject(data): Record<string, ThemeValue> {
      const res: Record<string, ThemeValue> = {};
      res[formatObjectFields.indexField] = data.id;
      res[formatObjectFields.colorField] = paintedColor(data.states.normal.fill, element);
      res[formatObjectFields.nameField] = data.text;
      return res;
    },
    textField: formatObjectFields.nameField,
  };
}

function checkOverlapping(firstRect: LabelRect, secondRect: LabelRect): boolean {
  return ((firstRect.x <= secondRect.x && secondRect.x <= firstRect.x + firstRect.width)
        || (firstRect.x >= secondRect.x && firstRect.x <= secondRect.x + secondRect.width))
        && ((firstRect.y <= secondRect.y && secondRect.y <= firstRect.y + firstRect.height)
            || (firstRect.y >= secondRect.y && firstRect.y <= secondRect.y + secondRect.height));
}

export const overlapping = {
  resolveLabelOverlappingInOneDirection,
};

/* eslint-disable @typescript-eslint/method-signature-style --
description subclasses define these as methods, which property signatures reject (TS2425) */
/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description chart widgets override these prototype members as methods */
export interface BaseChart extends DataSourcePluginMembers, TooltipPluginMembers {
  DEBUG_canvas: Canvas;
  DEBUG_dirtyCanvas: Canvas;
  __currentCanvas: Canvas;
  __originalCanvas: Canvas;
  __renderOptions?: ChartDrawOptions | null;
  _argumentAxes: AxisInstance[];
  _axesGroup: SvgElementInstance;
  _backgroundRect: SvgElementInstance;
  _canvasClipRect: SvgElementInstance;
  _constantLinesGroup: ChartConstantLinesGroup;
  _crosshairCursorGroup: SvgElementInstance;
  _currentRefreshData: string | null;
  _gridGroup: SvgElementInstance;
  _groupsData: GroupsData;
  _labelsAxesGroup: SvgElementInstance;
  _labelsGroup: SvgElementInstance;
  _lastRenderingTime: number;
  _legendDataField: string;
  _legendGroup: SvgElementInstance;
  _legendItemTextField: string;
  _legend: InstanceType<typeof Legend>;
  _needHandleRenderComplete: boolean;
  _panesBackgroundGroup: SvgElementInstance;
  _panesBorderGroup: SvgElementInstance;
  _rect: number[];
  _scaleBreaksGroup: SvgElementInstance;
  _scrollBar?: InstanceType<typeof ScrollBar> | null;
  _scrollBarGroup: SvgElementInstance;
  _seriesElementsDrawn: boolean;
  _seriesGroup: SvgElementInstance;
  _stripLabelAxesGroup: SvgElementInstance;
  _stripsGroup: SvgElementInstance;
  _title: InstanceType<typeof Title>;
  _tracker: ChartTracker | PieTracker;
  _trackerType: 'ChartTracker' | 'PieTracker';
  eventType: string;
  layoutManager: InstanceType<typeof LayoutManager>;
  needToPopulateSeries: boolean;
  series: WidgetSeries[];
  seriesFamilies: InstanceType<typeof SeriesFamily>[];

  _adjustSeriesLabels(moveLabelsFromCenter?: boolean): void;
  _appendAdditionalSeriesGroups(): void;
  _applyClipRects(panesBorderOptions?: PanesBorderOptions): void;
  _applyExtraSettings(series: WidgetSeries, drawOptions?: ChartDrawOptions): void;
  _executeAppendAfterSeries(append: () => void): void;
  _executeAppendBeforeSeries(append: () => void): void;
  _getArgFilter(series?: WidgetSeries): ValueFilter;
  _getValFilter(series?: WidgetSeries): ValueFilter;
  _applyPointMarkersAutoHiding(): void;
  _change_TITLE(): void;
  _checkPaneName(seriesTheme: ThemeValue): boolean;
  _correctAxes(): void;
  _createCrosshairCursor(): void;
  _createScrollBar(): void;
  _getExtraOptions(): ThemeValue;
  _getLayoutTargets(): LayoutTarget[];
  _getLegendCallBack(series: WidgetSeries): LegendCallback | undefined;
  _getLegendTargets(): LegendTarget[];
  _getValueAxis(paneName?: string, axisName?: string): SeriesSettings['valueAxis'];
  _groupSeries(): void;
  _isLegendInside(): boolean;
  _isRotated(): boolean;
  _layoutAxes(drawAxes: (needSpace?: ThemeValue) => void): void;
  _populateBusinessRange(
    updatedAxis?: ReturnType<WidgetSeries['getValueAxis']>,
    keepRange?: boolean,
  ): void;
  _populateMarginOptions(): void;
  _prepareToRender(drawOptions: ChartDrawOptions): PanesBorderOptions | undefined;
  _processSeriesFamilies(): void;
  _reinitAxes(): void;
  _renderAxes(
    drawOptions: ChartDrawOptions,
    panesBorderOptions?: PanesBorderOptions,
  ): ThemeValue;
  _renderTrackers(isLegendInside?: boolean): void;
  _resetAxesAnimation(isFirstDrawing?: boolean, isHorizontal?: boolean): void;
  _resolveLabelOverlappingShift(): void;
  _resolveLabelOverlappingStack(): void;
  _seriesPopulatedHandlerCore(): void;
  _shrinkAxes(sizeShortage?: ThemeValue, panesCanvases?: ThemeValue): void;
  _specialProcessSeries(): void;
  _updateLegendPosition(drawOptions?: ChartDrawOptions, legendHasInsidePosition?: boolean): void;
  _updateSeriesDimensions(drawOptions?: ChartDrawOptions): void;
  getAllSeries(): WidgetSeries[];
  getArgumentAxis(): AxisInstance | null;
}
/* eslint-enable @typescript-eslint/method-signature-style */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description chart widgets override these prototype members as methods */
export class BaseChart extends BaseWidget {
  _getThemeManagerOptions(): ThemeValue {
    const themeOptions = super._getThemeManagerOptions();

    themeOptions.options = this.option();
    return themeOptions;
  }

  _createThemeManager(): ThemeManagerInstance {
    const chartOption = this.option();
    const themeManager = new ThemeManager(this._getThemeManagerOptions());

    themeManager.setTheme(chartOption.theme, chartOption.rtlEnabled);
    return themeManager;
  }

  _initCore(): void {
    this._canvasClipRect = this._renderer.clipRect();

    this._createHtmlStructure();
    this._createLegend();
    this._createTracker();
    this._needHandleRenderComplete = true;
    this.layoutManager = new LayoutManager();
    this._createScrollBar();

    eventsEngine.on(this._$element, 'contextmenu', (event) => {
      /// #DEBUG
      this.eventType = 'contextmenu';
      /// #ENDDEBUG
      if (isTouchEvent(event) || isPointerEvent(event)) {
        event.preventDefault();
      }
    });
    eventsEngine.on(this._$element, 'MSHoldVisual', (event) => {
      /// #DEBUG
      this.eventType = 'MSHoldVisual';
      /// #ENDDEBUG
      event.preventDefault();
    });
  }

  // Common functionality is overridden because Chart has its own layout logic.
  // Nevertheless common logic should be used.

  _layoutManagerOptions(): AdaptiveLayoutOptions {
    const options: AdaptiveLayoutOptions = this._themeManager.getOptions('adaptiveLayout');
    return options;
  }

  _reinit(): void {
    _setCanvasValues(this._canvas);
    this._reinitAxes();

    this._requestChange([
      'DATA_SOURCE',
      'DATA_INIT',
      'CORRECT_AXIS',
      'FULL_RENDER',
    ]);
  }

  _createHtmlStructure(): void {
    const renderer = this._renderer;
    const { root } = renderer;
    const createConstantLinesGroup = function (): SvgElementInstance {
      // TODO: Must be created in the same place where used (advanced chart)
      return renderer.g().attr({ class: 'dxc-constant-lines-group' }).linkOn(root, 'constant-lines');
    };

    this._constantLinesGroup = {
      dispose(this: ChartConstantLinesGroup): void {
        this.under.dispose();
        this.above.dispose();
      },
      linkOff(this: ChartConstantLinesGroup): void {
        this.under.linkOff();
        this.above.linkOff();
      },
      clear(this: ChartConstantLinesGroup): void {
        this.under.linkRemove().clear();
        this.above.linkRemove().clear();
      },
      linkAppend(this: ChartConstantLinesGroup): void {
        this.under.linkAppend();
        this.above.linkAppend();
      },
    } as ChartConstantLinesGroup;
    this._labelsAxesGroup = renderer.g().attr({ class: 'dxc-elements-axes-group' });

    const appendLabelsAxesGroup = (): void => {
      this._labelsAxesGroup.linkOn(root, 'elements');
    };

    this._backgroundRect = renderer.rect().attr({ fill: 'gray', opacity: 0.0001 }).append(root);
    this._panesBackgroundGroup = renderer.g().attr({ class: 'dxc-background' }).append(root);

    this._stripsGroup = renderer.g().attr({ class: 'dxc-strips-group' }).linkOn(root, 'strips'); // TODO: Must be created in the same place where used (advanced chart)
    this._gridGroup = renderer.g().attr({ class: 'dxc-grids-group' }).linkOn(root, 'grids'); // TODO: Must be created in the same place where used (advanced chart)
    this._panesBorderGroup = renderer.g().attr({ class: 'dxc-border' }).linkOn(root, 'border'); // TODO: Must be created in the same place where used (chart)
    this._axesGroup = renderer.g().attr({ class: 'dxc-axes-group' }).linkOn(root, 'axes'); // TODO: Must be created in the same place where used (advanced chart)
    this._executeAppendBeforeSeries(appendLabelsAxesGroup);
    this._stripLabelAxesGroup = renderer.g().attr({ class: 'dxc-strips-labels-group' }).linkOn(root, 'strips-labels'); // TODO: Must be created in the same place where used (advanced chart)
    this._constantLinesGroup.under = createConstantLinesGroup();
    this._seriesGroup = renderer.g().attr({ class: 'dxc-series-group' }).linkOn(root, 'series');
    this._executeAppendAfterSeries(appendLabelsAxesGroup);
    this._constantLinesGroup.above = createConstantLinesGroup();
    this._scaleBreaksGroup = renderer.g().attr({ class: 'dxc-scale-breaks' }).linkOn(root, 'scale-breaks');
    this._labelsGroup = renderer.g().attr({ class: 'dxc-labels-group' }).linkOn(root, 'labels');
    this._crosshairCursorGroup = renderer.g().attr({ class: 'dxc-crosshair-cursor' }).linkOn(root, 'crosshair');
    this._legendGroup = renderer.g().attr({ class: 'dxc-legend', 'clip-path': this._getCanvasClipRectID() }).linkOn(root, 'legend').linkAppend()
      .enableLinks();
    this._scrollBarGroup = renderer.g().attr({ class: 'dxc-scroll-bar' }).linkOn(root, 'scroll-bar');
  }

  _disposeObjectsInArray(propName: string, fieldNames?: string[]): void {
    (this[propName] || []).forEach((item) => {
      if (fieldNames && item) {
        fieldNames.forEach((field) => {
          item[field]?.dispose();
        });
      } else {
        item?.dispose();
      }
    });
    this[propName] = null;
  }

  _disposeCore(): void {
    const disposeObject = (propName: string): void => {
      // TODO: What is the purpose of the `if` check in a private function?
      if (this[propName]) {
        this[propName].dispose();
        this[propName] = null;
      }
    };
    const unlinkGroup = (name: string): void => {
      this[name].linkOff();
    };
    const disposeObjectsInArray = this._disposeObjectsInArray;

    this._renderer.stopAllAnimations();

    disposeObjectsInArray.call(this, 'series');

    disposeObject('_tracker');
    disposeObject('_crosshair');

    Object.assign(this, {
      layoutManager: null, _userOptions: null, _canvas: null, _groupsData: null,
    });

    unlinkGroup('_stripsGroup');
    unlinkGroup('_gridGroup');
    unlinkGroup('_axesGroup');

    unlinkGroup('_constantLinesGroup');

    unlinkGroup('_stripLabelAxesGroup');
    unlinkGroup('_panesBorderGroup');
    unlinkGroup('_seriesGroup');
    unlinkGroup('_labelsGroup');
    unlinkGroup('_crosshairCursorGroup');
    unlinkGroup('_legendGroup');
    unlinkGroup('_scrollBarGroup');
    unlinkGroup('_scaleBreaksGroup');

    disposeObject('_canvasClipRect');
    disposeObject('_panesBackgroundGroup');
    disposeObject('_backgroundRect');

    disposeObject('_stripsGroup');
    disposeObject('_gridGroup');
    disposeObject('_axesGroup');

    disposeObject('_constantLinesGroup');

    disposeObject('_stripLabelAxesGroup');
    disposeObject('_panesBorderGroup');
    disposeObject('_seriesGroup');
    disposeObject('_labelsGroup');
    disposeObject('_crosshairCursorGroup');
    disposeObject('_legendGroup');
    disposeObject('_scrollBarGroup');
    disposeObject('_scaleBreaksGroup');
  }

  _getAnimationOptions(): ThemeValue {
    return this._themeManager.getOptions('animation');
  }

  _getDefaultSize(): Size {
    return { width: 400, height: 400 };
  }

  // TODO: Theme manager should stop knowing about user options then this method can be removed

  _getOption(name: string): ThemeValue {
    return this._themeManager.getOptions(name);
  }

  _applySize(rect: number[]): void {
    this._rect = rect.slice();

    if (!this._changes.has('FULL_RENDER')) {
      this._processRefreshData(RESIZE_REFRESH_ACTION);
    }
  }

  // _resize: function () {
  //    if (this._updateLockCount) {// T244164
  //        this._processRefreshData(RESIZE_REFRESH_ACTION);
  //    } else {
  //        this._render(this.__renderOptions || { animate: false, isResize: true });
  //    }
  // }

  _resize(): void {
    this._doRender(this.__renderOptions || { animate: false, isResize: true });
  }

  _createTracker(): void {
    this._tracker = new trackerModule[this._trackerType]({
      seriesGroup: this._seriesGroup,
      renderer: this._renderer,
      tooltip: this._tooltip,
      legend: this._legend,
      eventTrigger: this._eventTrigger,
    });
  }

  _getTrackerSettings(): ThemeValue {
    return extend({ chart: this }, this._getSelectionModes());
  }

  _getSelectionModes(): SeriesModes {
    const themeManager = this._themeManager;

    return {
      seriesSelectionMode: themeManager.getOptions('seriesSelectionMode'),
      pointSelectionMode: themeManager.getOptions('pointSelectionMode'),
    };
  }

  _updateTracker(trackerCanvases: TrackerCanvas[]): void {
    this._tracker.update(this._getTrackerSettings());
    this._tracker.setCanvases({
      left: 0,
      right: this._canvas.width,
      top: 0,
      bottom: this._canvas.height,
    }, trackerCanvases);
  }

  _createCanvasFromRect(rect: number[]): Canvas {
    const currentCanvas = this._canvas;
    return _setCanvasValues({
      left: rect[0],
      top: rect[1],
      right: currentCanvas.width - rect[2],
      bottom: currentCanvas.height - rect[3],
      width: currentCanvas.width,
      height: currentCanvas.height,
    });
  }

  _doRender(_options: ChartDrawOptions): void {
    if (this._canvas.width === 0 && this._canvas.height === 0) return;

    this._resetIsReady(); // T207606
    const drawOptions = this._prepareDrawOptions(_options);
    const { recreateCanvas } = drawOptions;

    // T207665
    this._preserveOriginalCanvas();

    // T207665
    if (recreateCanvas) {
      this.__currentCanvas = this._canvas;
    } else {
      this._canvas = this.__currentCanvas;
    }

    /// #DEBUG
    this.DEBUG_canvas = _setCanvasValues(this._canvas);
    /// #ENDDEBUG

    if (recreateCanvas) {
      this._updateCanvasClipRect(this._canvas);
    }

    this._canvas = this._createCanvasFromRect(this._rect);

    this._renderer.stopAllAnimations(true);
    this._cleanGroups();
    const startTime = new Date();
    this._renderElements(drawOptions);

    this._lastRenderingTime = Number(new Date()) - Number(startTime);
  }

  _preserveOriginalCanvas(): void {
    this.__originalCanvas = this._canvas;
    // NOTE: Instance of the original canvas must be preserved
    this._canvas = extend({}, this._canvas);
  }

  _renderElements(drawOptions: PreparedDrawOptions): void {
    const preparedOptions = this._prepareToRender(drawOptions);
    const isRotated = this._isRotated();
    const isLegendInside = this._isLegendInside();
    const trackerCanvases: TrackerCanvas[] = [];
    const dirtyCanvas = extend({}, this._canvas);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let zoomMinArg;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let zoomMaxArg;

    /// #DEBUG
    this.DEBUG_dirtyCanvas = dirtyCanvas;
    /// #ENDDEBUG

    this._renderer.lock();

    if (drawOptions.drawLegend && this._legend) {
      this._legendGroup.linkAppend();
    }

    this.layoutManager.setOptions(this._layoutManagerOptions());

    const layoutTargets = this._getLayoutTargets();

    this._layoutAxes((needSpace) => {
      const axisDrawOptions = needSpace
        ? extend({}, drawOptions, { animate: false, recreateCanvas: true })
        : drawOptions;
      const canvas = this._renderAxes(axisDrawOptions, preparedOptions);
      this._shrinkAxes(needSpace, canvas);
    });

    this._applyClipRects(preparedOptions);
    this._appendSeriesGroups();
    this._createCrosshairCursor();

    layoutTargets.forEach(({ canvas }) => {
      trackerCanvases.push({
        left: canvas.left,
        right: canvas.width - canvas.right,
        top: canvas.top,
        bottom: canvas.height - canvas.bottom,
      });
    });

    if (this._scrollBar) {
      const argBusinessRange = this._argumentAxes[0].getTranslator().getBusinessRange();
      if ((argBusinessRange.axisType === 'discrete' && argBusinessRange.categories && argBusinessRange.categories.length <= 1)
                || (argBusinessRange.axisType !== 'discrete' && argBusinessRange.min === argBusinessRange.max)) {
        zoomMinArg = undefined;
        zoomMaxArg = undefined;
      } else {
        zoomMinArg = argBusinessRange.minVisible;
        zoomMaxArg = argBusinessRange.maxVisible;
      }

      const argumentAxis = this._argumentAxes[0];

      this._scrollBar
        .init(
          argBusinessRange,
          !argumentAxis.getOptions().valueMarginsEnabled,
          argumentAxis.getWholeRangeBreaks(),
        )
        .setPosition(zoomMinArg, zoomMaxArg);
    }

    this._updateTracker(trackerCanvases);
    this._updateLegendPosition(drawOptions, isLegendInside);
    this._applyPointMarkersAutoHiding();
    this._renderSeries(drawOptions, isRotated, isLegendInside);

    this._renderGraphicObjects();

    this._renderer.unlock();
  }

  _appendSeriesGroups(): void {
    this._seriesGroup.linkAppend();
    this._labelsGroup.linkAppend();
    this._appendAdditionalSeriesGroups();
  }

  _renderSeries(
    drawOptions: PreparedDrawOptions,
    isRotated: boolean,
    isLegendInside: boolean,
  ): void {
    this._calculateSeriesLayout(drawOptions, isRotated);
    this._renderSeriesElements(drawOptions, isLegendInside);
  }

  _calculateSeriesLayout(drawOptions: PreparedDrawOptions, isRotated: boolean): void {
    drawOptions.hideLayoutLabels = this.layoutManager.needMoreSpaceForPanesCanvas(
      this._getLayoutTargets(),
      isRotated,
    ) && !this._themeManager.getOptions('adaptiveLayout').keepLabels;

    this._updateSeriesDimensions(drawOptions);
  }

  _getPointsToAnimation(series: WidgetSeries[]): number[] {
    const argViewPortFilter = this._getArgFilter();

    return series.map((s) => {
      const valViewPortFilter = this._getValFilter(s);

      return s
        .getPoints()
        .filter(
          (p) => p.getOptions().visible
            && argViewPortFilter(p.argument)
            && (valViewPortFilter(p.getMinValue(true)) || valViewPortFilter(p.getMaxValue(true))),
        ).length;
    });
  }

  _renderSeriesElements(drawOptions: PreparedDrawOptions, isLegendInside: boolean): void {
    const { series } = this;
    const resolveLabelOverlapping = this._themeManager.getOptions('resolveLabelOverlapping');
    const pointsToAnimation = this._getPointsToAnimation(series);

    series.forEach((singleSeries, index) => {
      this._applyExtraSettings(singleSeries, drawOptions);
      const animationEnabled = drawOptions.animate
                && pointsToAnimation[index] <= drawOptions.animationPointsLimit
                && this._renderer.animationEnabled();

      singleSeries.draw(
        animationEnabled,
        drawOptions.hideLayoutLabels,
        this._getLegendCallBack(singleSeries),
      );
    });

    if (resolveLabelOverlapping === 'none') {
      this._adjustSeriesLabels(false);
    } else {
      this._locateLabels(resolveLabelOverlapping);
    }

    this._renderTrackers(isLegendInside);
    this._tracker.repairTooltip();

    this._renderExtraElements();
    this._clearCanvas();
    this._seriesElementsDrawn = true;
  }

  _changesApplied(): void {
    if (this._seriesElementsDrawn) {
      this._seriesElementsDrawn = false;
      this._drawn();
      this._renderCompleteHandler();
    }
  }

  _locateLabels(resolveLabelOverlapping: string): void {
    this._resolveLabelOverlapping(resolveLabelOverlapping);
  }

  _renderExtraElements(): void {}

  _clearCanvas(): void {
    // T207665, T336349, T503616
    this._canvas = this.__originalCanvas;
  }

  _resolveLabelOverlapping(resolveLabelOverlapping: string): unknown {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the switch below
    let func: ((this: BaseChart) => void) | undefined;
    switch (resolveLabelOverlapping) {
      case 'stack':
        func = this._resolveLabelOverlappingStack;
        break;
      case 'hide':
        func = this._resolveLabelOverlappingHide;
        break;
      case 'shift':
        func = this._resolveLabelOverlappingShift;
        break;
      default:
        break;
    }
    return isFunction(func) && func.call(this);
  }

  _getVisibleSeries(): WidgetSeries[] {
    return grep(this.getAllSeries(), (series) => series.isVisible());
  }

  _resolveLabelOverlappingHide(): void {
    const labels: PointLabel[] = [];
    const series = this._getVisibleSeries();

    for (const singleSeries of series) {
      const points: WidgetPoint[] = singleSeries.getVisiblePoints();

      for (const point of points) {
        labels.push(...point.getLabels());
      }
    }

    for (let i = 0; i < labels.length; i += 1) {
      const currentLabel: PointLabel = labels[i];
      if (currentLabel.isVisible()) {
        const currentLabelRect: LabelRect = currentLabel.getBoundingRect();

        for (let j = i + 1; j < labels.length; j += 1) {
          const nextLabel: PointLabel = labels[j];
          const nextLabelRect: LabelRect = nextLabel.getBoundingRect();
          // eslint-disable-next-line max-depth -- the nested steps share the loop state
          if (checkOverlapping(currentLabelRect, nextLabelRect)) {
            nextLabel.draw(false);
          }
        }
      }
    }
  }

  _cleanGroups(): void {
    // TODO: Must be removed in the same place where appended (advanced chart)
    this._stripsGroup.linkRemove().clear();
    // TODO: Must be removed in the same place where appended (advanced chart)
    this._gridGroup.linkRemove().clear();
    // TODO: Must be removed in the same place where appended (advanced chart)
    this._axesGroup.linkRemove().clear();
    // TODO: Must be removed in the same place where appended (advanced chart)
    this._constantLinesGroup.clear();
    // TODO: Must be removed in the same place where appended (advanced chart)
    this._stripLabelAxesGroup.linkRemove().clear();
    // that._seriesGroup.linkRemove().clear();
    this._labelsGroup.linkRemove().clear();
    this._crosshairCursorGroup.linkRemove().clear();
    this._scaleBreaksGroup.linkRemove().clear();
  }

  _allowLegendInsidePosition(): boolean {
    return false;
  }

  _createLegend(): void {
    const legendSettings = getLegendSettings(this._legendDataField, this._renderer.root.element);

    this._legend = new Legend({
      renderer: this._renderer,
      widget: this,
      group: this._legendGroup,
      backgroundClass: 'dxc-border',
      itemGroupClass: 'dxc-item',
      titleGroupClass: 'dxc-title',
      textField: legendSettings.textField,
      getFormatObject: legendSettings.getFormatObject,
      allowInsidePosition: this._allowLegendInsidePosition(),
    });

    this._updateLegend();

    this._layout.add(this._legend);
  }

  _updateLegend(): void {
    const themeManager = this._themeManager;
    const legendOptions = themeManager.getOptions('legend');
    const legendData = this._getLegendData();

    legendOptions.containerBackgroundColor = themeManager.getOptions('containerBackgroundColor');
    legendOptions._incidentOccurred = this._incidentOccurred; // TODO: Why is `_` used?
    this._legend.update(legendData, legendOptions, themeManager.theme('legend').title);
    this._change(['LAYOUT']);
  }

  _prepareDrawOptions(drawOptions: ChartDrawOptions): PreparedDrawOptions {
    const animationOptions = this._getAnimationOptions();
    const options = extend<PreparedDrawOptions>(
      {},
      {
        force: false,
        adjustAxes: true,
        drawLegend: true,
        drawTitle: true,
        animate: animationOptions.enabled,
        animationPointsLimit: animationOptions.maxPointCountSupported,
      },
      drawOptions,
      this.__renderOptions,
    ); // NOTE: This is to support `render` method options
    if (!_isDefined(options.recreateCanvas)) {
      options.recreateCanvas = options.adjustAxes && options.drawLegend && options.drawTitle;
    }
    return options;
  }

  _processRefreshData(newRefreshAction: string): void {
    const currentRefreshActionPosition = ACTIONS_BY_PRIORITY.indexOf(this._currentRefreshData);
    const newRefreshActionPosition = ACTIONS_BY_PRIORITY.indexOf(newRefreshAction);
    if (
      !this._currentRefreshData
      || (currentRefreshActionPosition >= 0
        && newRefreshActionPosition < currentRefreshActionPosition)
    ) {
      this._currentRefreshData = newRefreshAction;
      // this._invalidate();
    }

    this._requestChange(['REFRESH']);
  }

  _getLegendData(): LegendDataItem[] {
    return _map(this._getLegendTargets(), (item) => {
      const { legendData } = item;
      const style = item.getLegendStyles;
      let { opacity } = style.normal;

      if (!item.visible) {
        if (!_isDefined(opacity) || opacity > DEFAULT_OPACITY) {
          opacity = DEFAULT_OPACITY;
        }
        legendData.textOpacity = DEFAULT_OPACITY;
      }
      const opacityStyle = { opacity };
      legendData.states = {
        hover: extend({}, style.hover, opacityStyle),
        selection: extend({}, style.selection, opacityStyle),
        normal: extend({}, style.normal, opacityStyle),
      };

      return legendData;
    });
  }

  _getLegendOptions(item: ThemeValue): LegendTarget {
    return {
      legendData: {
        text: item[this._legendItemTextField],
        id: item.index,
        visible: true,
      } as LegendDataItem,
      getLegendStyles: item.getLegendStyles(),
      visible: item.isVisible(),
    };
  }

  _disposeSeries(seriesIndex?: number): void {
    if (this.series) {
      if (_isDefined(seriesIndex)) {
        this.series[seriesIndex].dispose();
        this.series.splice(seriesIndex, 1);
      } else {
        this.series.forEach((s) => s.dispose());
        this.series.length = 0;
      }
    }
    if (!this.series?.length) {
      this.series = [];
    }
  }

  _disposeSeriesFamilies(): void {
    (this.seriesFamilies || []).forEach((family) => { family.dispose(); });
    Object.assign(this, { seriesFamilies: null });
    this._needHandleRenderComplete = true;
  }

  _optionChanged(arg: Record<string, ThemeValue>): void {
    this._themeManager.resetOptions(arg.name);
    super._optionChanged(arg);
  }

  _applyChanges(): void {
    this._themeManager.update(this._options.silent());
    super._applyChanges();
  }

  _change_ANIMATION(): void {
    this._renderer.updateAnimationOptions(this._getAnimationOptions());
  }

  _change_DATA_SOURCE(): void {
    this._needHandleRenderComplete = true;
    this._updateDataSource();
  }

  _change_PALETTE(): void {
    this._themeManager.updatePalette();
    this._refreshSeries('DATA_INIT');
  }

  _change_REFRESH_SERIES_DATA_INIT(): void {
    this._refreshSeries('DATA_INIT');
  }

  _change_DATA_INIT(): void {
    if ((!this.series || this.needToPopulateSeries) && !this._changes.has('FORCE_DATA_INIT')) {
      this._dataInit();
    }
  }

  _change_FORCE_DATA_INIT(): void {
    this._dataInit();
  }

  _change_REFRESH_SERIES_FAMILIES(): void {
    this._processSeriesFamilies();
    this._populateBusinessRange();
    this._processRefreshData(FORCE_RENDER_REFRESH_ACTION);
  }

  _change_FORCE_RENDER(): void {
    this._processRefreshData(FORCE_RENDER_REFRESH_ACTION);
  }

  _change_AXES_AND_PANES(): void {
    this._refreshSeries('INIT');
  }

  _change_ROTATED(): void {
    this._createScrollBar();
    this._refreshSeries('INIT');
  }

  _change_REFRESH_SERIES_REINIT(): void {
    this._refreshSeries('INIT');
  }

  _change_REFRESH_AXES(): void {
    _setCanvasValues(this._canvas);
    this._reinitAxes();

    this._requestChange([
      'CORRECT_AXIS',
      'FULL_RENDER',
    ]);
  }

  _change_SCROLL_BAR(): void {
    this._createScrollBar();
    this._processRefreshData(FORCE_RENDER_REFRESH_ACTION);
  }

  _change_REINIT(): void {
    this._processRefreshData(REINIT_REFRESH_ACTION);
  }

  _change_FORCE_DRAWING(): void {
    this._resetComponentsAnimation();
  }

  _change_FORCE_FIRST_DRAWING(): void {
    this._resetComponentsAnimation(true);
  }

  _resetComponentsAnimation(isFirstDrawing?: boolean): void {
    this.series.forEach((s) => { s.resetApplyingAnimation(isFirstDrawing); });
    this._resetAxesAnimation(isFirstDrawing);
  }

  _refreshSeries(actionName: string): void {
    this.needToPopulateSeries = true;
    this._requestChange([actionName]);
  }

  _change_CORRECT_AXIS(): void {
    this._correctAxes();
  }

  _doRefresh(): void {
    const methodName = this._currentRefreshData;
    if (methodName) {
      this._currentRefreshData = null;
      this._renderer.stopAllAnimations(true);
      this[methodName]();
    }
  }

  _updateCanvasClipRect(canvas: Canvas): void {
    const width = Math.max(canvas.width - canvas.left - canvas.right, 0);
    const height = Math.max(canvas.height - canvas.top - canvas.bottom, 0);

    this._canvasClipRect.attr({
      x: canvas.left, y: canvas.top, width, height,
    });
    this._backgroundRect.attr({
      x: canvas.left, y: canvas.top, width, height,
    });
  }

  _getCanvasClipRectID(): string | undefined {
    return this._canvasClipRect.id;
  }

  _dataSourceChangedHandler(): void {
    if (this._changes.has('INIT')) {
      this._requestChange(['DATA_INIT']);
    } else {
      this._requestChange(['FORCE_DATA_INIT']);
    }
  }

  _dataInit(): void {
    this._dataSpecificInit(true);
  }

  _processSingleSeries(singleSeries: WidgetSeries): void {
    singleSeries.createPoints(false);
  }

  _handleSeriesDataUpdated(): void {
    if (this._getVisibleSeries().some((s) => s.useAggregation())) {
      this._populateMarginOptions();
    }

    this.series.forEach((s) => this._processSingleSeries(s), this);
  }

  _dataSpecificInit(needRedraw: boolean): void {
    if (!this.series || this.needToPopulateSeries) {
      this.series = this._populateSeries();
    }
    this._repopulateSeries();
    this._seriesPopulatedHandlerCore();
    this._populateBusinessRange();
    this._tracker.updateSeries(this.series, this._changes.has('INIT'));
    this._updateLegend();
    if (needRedraw) {
      this._requestChange(['FULL_RENDER']);
    }
    // needRedraw && that._forceRender();
  }

  _forceRender(): void {
    this._doRender({ force: true });
  }

  _repopulateSeries(): void {
    const themeManager = this._themeManager;
    const data = this._dataSourceItems();
    const dataValidatorOptions = themeManager.getOptions('dataPrepareSettings');
    const seriesTemplate = themeManager.getOptions('seriesTemplate');

    if (seriesTemplate) {
      this._populateSeries(data);
    }

    this._groupSeries();
    const parsedData = validateData(
      data,
      this._groupsData,
      this._incidentOccurred,
      dataValidatorOptions,
    );
    themeManager.resetPalette();

    this.series.forEach((singleSeries) => {
      singleSeries.updateData(parsedData[singleSeries.getArgumentField()]);
    });

    this._handleSeriesDataUpdated();
  }

  _renderCompleteHandler(): void {
    let allSeriesInited = true;
    if (this._needHandleRenderComplete) {
      this.series.forEach((s) => {
        allSeriesInited = allSeriesInited && s.canRenderCompleteHandle();
      });
      if (allSeriesInited) {
        this._needHandleRenderComplete = false;
        this._eventTrigger('done', { target: this });
      }
    }
  }

  _dataIsReady(): boolean {
    // In order to support scenario when chart is created without "dataSource" and it is considered
    // as data is being loaded the check for state of "dataSource" option is added
    return _isDefined(this.option('dataSource')) && this._dataIsLoaded();
  }

  _populateSeriesOptions(data?: ThemeValue[]): ThemeValue[] {
    const themeManager = this._themeManager;
    const seriesTemplate = themeManager.getOptions('seriesTemplate');
    const seriesOptions = seriesTemplate ? processSeriesTemplate(seriesTemplate, data || []) : this.option('series');
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let allSeriesOptions;
    if (isArray(seriesOptions)) {
      allSeriesOptions = seriesOptions;
    } else if (seriesOptions) {
      allSeriesOptions = [seriesOptions];
    } else {
      allSeriesOptions = [];
    }
    const extraOptions = this._getExtraOptions();
    const seriesThemes: ThemeValue[] = [];
    const seriesVisibilityChanged = (target?: WidgetSeries): void => {
      this._specialProcessSeries();
      this._populateBusinessRange(target && target.getValueAxis(), true);
      this._renderer.stopAllAnimations(true);
      this._updateLegend();
      this._requestChange(['FULL_RENDER']);
    };

    for (let i = 0; i < allSeriesOptions.length; i += 1) {
      const particularSeriesOptions: ThemeValue = extend(
        true,
        {},
        allSeriesOptions[i],
        extraOptions,
      );

      if (!_isDefined(particularSeriesOptions.name) || particularSeriesOptions.name === '') {
        particularSeriesOptions.name = `Series ${(i + 1).toString()}`;
      }

      particularSeriesOptions.rotated = this._isRotated();
      particularSeriesOptions.customizePoint = themeManager.getOptions('customizePoint');
      particularSeriesOptions.customizeLabel = themeManager.getOptions('customizeLabel');
      particularSeriesOptions.visibilityChanged = seriesVisibilityChanged;
      particularSeriesOptions.incidentOccurred = this._incidentOccurred;

      const seriesTheme: ThemeValue = themeManager.getOptions('series', particularSeriesOptions, allSeriesOptions.length);

      if (this._checkPaneName(seriesTheme)) {
        seriesThemes.push(seriesTheme);
      }
    }

    return seriesThemes;
  }

  _populateSeries(data?: ThemeValue[]): WidgetSeries[] {
    const seriesBasis: SeriesBasis[] = [];
    const incidentOccurred = this._incidentOccurred;
    const seriesThemes: ThemeValue[] = this._populateSeriesOptions(data);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let particularSeries: WidgetSeries;
    let disposeSeriesFamilies = false;

    this.needToPopulateSeries = false;

    seriesThemes.forEach((theme) => {
      const findSeries = (s: WidgetSeries): boolean => s.name === theme.name
        && !seriesBasis.map((sb) => sb.series).includes(s);

      const curSeries = this.series?.find(findSeries);
      if (curSeries && curSeries.type === theme.type) {
        seriesBasis.push({ series: curSeries, options: theme });
      } else {
        seriesBasis.push({ options: theme });
        disposeSeriesFamilies = true;
      }
    });

    if (this.series?.length !== 0) {
      this._tracker.clearHover();
    }

    _reverseEach(this.series, (index, series) => {
      if (!seriesBasis.some((s) => series === s.series)) {
        this._disposeSeries(index);
        disposeSeriesFamilies = true;
      }
    });

    if (!disposeSeriesFamilies) {
      disposeSeriesFamilies = seriesBasis.some(
        (sb) => {
          const { name, index } = sb.series as WidgetSeries;
          return name !== seriesThemes[index].name;
        },
      );
    }

    this.series = [];
    if (disposeSeriesFamilies) {
      this._disposeSeriesFamilies();
    }
    this._themeManager.resetPalette();
    const eventPipe = (eventData: Parameters<SeriesInstance['notify']>[0]): void => {
      this.series.forEach((currentSeries) => {
        currentSeries.notify(eventData);
      });
    };

    seriesBasis.forEach((basis) => {
      const seriesTheme = basis.options;
      const argumentAxis = this._argumentAxes?.filter((a) => a.pane === seriesTheme.pane)[0]
        ?? this.getArgumentAxis();
      const renderSettings = {
        commonSeriesModes: this._getSelectionModes(),
        argumentAxis,
        valueAxis: this._getValueAxis(seriesTheme.pane, seriesTheme.axis),
      };
      if (basis.series) {
        particularSeries = basis.series;
        particularSeries.updateOptions(seriesTheme, renderSettings);
      } else {
        particularSeries = new Series(extend({
          renderer: this._renderer,
          seriesGroup: this._seriesGroup,
          labelsGroup: this._labelsGroup,
          eventTrigger: this._eventTrigger,
          eventPipe,
          incidentOccurred,
        }, renderSettings), seriesTheme);
      }
      if (!particularSeries.isUpdated) {
        incidentOccurred('E2101', [seriesTheme.type]);
      } else {
        particularSeries.index = this.series.length;
        this.series.push(particularSeries);
      }
    });

    return this.series;
  }

  getStackedPoints(point: WidgetPoint): WidgetPoint[] {
    const stackName = point.series.getStackName();
    return this._getVisibleSeries().reduce<WidgetPoint[]>((stackPoints, series) => {
      let collectedPoints = stackPoints;
      if (
        !_isDefined(series.getStackName())
        || !_isDefined(stackName)
        || stackName === series.getStackName()
      ) {
        collectedPoints = collectedPoints.concat(series.getPointsByArg(point.argument));
      }
      return collectedPoints;
    }, []);
  }

  // API

  hideTooltip(): void {
    this._tracker._hideTooltip();
  }

  clearHover(): void {
    this._tracker.clearHover();
  }

  render(renderOptions?: ChartDrawOptions): this {
    this.__renderOptions = renderOptions;
    this.__forceRender = renderOptions && renderOptions.force;
    super.render();
    Object.assign(this, { __renderOptions: null, __forceRender: null });
    return this;
  }

  refresh(): void {
    this._disposeSeries();
    this._disposeSeriesFamilies();
    this._requestChange(['CONTAINER_SIZE', 'REFRESH_SERIES_REINIT']);
  }

  _getMinSize(): number[] {
    const adaptiveLayout = this._layoutManagerOptions();
    return [adaptiveLayout.width, adaptiveLayout.height];
  }

  _change_REFRESH(): void {
    if (!this._changes.has('INIT')) {
      this._doRefresh();
    } else {
      this._currentRefreshData = null;
    }
  }

  _change_FULL_RENDER(): void {
    this._forceRender();
    this._changes.remove('FULL_RENDER');
  }

  _change_INIT(): void {
    this._reinit();
  }

  _stopCurrentHandling(): void {
    if (this._disposed) {
      return;
    }
    this._tracker.stopCurrentHandling();
  }
}

setupWidgetPrototype(BaseChart, {
  _executeAppendBeforeSeries: noop,

  _executeAppendAfterSeries: noop,

  _getArgFilter: acceptAllFilter,

  _getValFilter: acceptAllFilter,

  _eventsMap: {
    onSeriesClick: { name: 'seriesClick' },
    onPointClick: { name: 'pointClick' },
    onArgumentAxisClick: { name: 'argumentAxisClick' },
    onLegendClick: { name: 'legendClick' },
    onSeriesSelectionChanged: { name: 'seriesSelectionChanged' },
    onPointSelectionChanged: { name: 'pointSelectionChanged' },
    onSeriesHoverChanged: { name: 'seriesHoverChanged' },
    onPointHoverChanged: { name: 'pointHoverChanged' },
    onDone: { name: 'done', actionSettings: { excludeValidators: ['disabled'] } },
    onZoomStart: { name: 'zoomStart' },
    onZoomEnd: { name: 'zoomEnd' },
  },

  _fontFields: [`legend.${FONT}`, `legend.title.${FONT}`, `legend.title.subtitle.${FONT}`, `commonSeriesSettings.label.${FONT}`],

  _rootClassPrefix: 'dxc',

  _rootClass: 'dxc-chart',

  _initialChanges: ['INIT'],

  _themeDependentChanges: ['REFRESH_SERIES_REINIT'],

  _getLayoutItems: noop,

  _correctAxes: noop,

  _trackerType: 'ChartTracker',

  _layoutAxes: noop,

  _updateLegendPosition: noop,

  _createCrosshairCursor: noop,

  _optionChangesMap: {
    animation: 'ANIMATION',
    dataSource: 'DATA_SOURCE',
    palette: 'PALETTE',
    paletteExtensionMode: 'PALETTE',

    legend: 'FORCE_DATA_INIT',
    seriesTemplate: 'FORCE_DATA_INIT',

    export: 'FORCE_RENDER',

    valueAxis: 'AXES_AND_PANES',
    argumentAxis: 'AXES_AND_PANES',
    commonAxisSettings: 'AXES_AND_PANES',
    panes: 'AXES_AND_PANES',
    commonPaneSettings: 'AXES_AND_PANES',
    defaultPane: 'AXES_AND_PANES',
    containerBackgroundColor: 'AXES_AND_PANES',

    rotated: 'ROTATED',

    autoHidePointMarkers: 'REFRESH_SERIES_REINIT',
    customizePoint: 'REFRESH_SERIES_REINIT',
    customizeLabel: 'REFRESH_SERIES_REINIT',

    scrollBar: 'SCROLL_BAR',
  },

  _optionChangesOrder: ['ROTATED', 'PALETTE', 'REFRESH_SERIES_REINIT', 'USE_SPIDER_WEB', 'AXES_AND_PANES', 'INIT', 'REINIT', 'DATA_SOURCE', 'REFRESH_SERIES_DATA_INIT', 'DATA_INIT', 'FORCE_DATA_INIT', 'REFRESH_AXES', 'CORRECT_AXIS'],

  _customChangesOrder: ['ANIMATION', 'REFRESH_SERIES_FAMILIES', 'FORCE_FIRST_DRAWING', 'FORCE_DRAWING',
    'FORCE_RENDER', 'VISUAL_RANGE', 'SCROLL_BAR', 'REINIT', 'REFRESH', 'FULL_RENDER'],

  _resetAxesAnimation: noop,

  getAllSeries: function getAllSeries(this: BaseChart): WidgetSeries[] {
    return (this.series || []).slice();
  },

  getSeriesByName: function getSeriesByName(
    this: BaseChart,
    name: string,
  ): WidgetSeries | null {
    const found = (this.series || []).find((singleSeries) => singleSeries.name === name);
    return found || null;
  },

  getSeriesByPos: function getSeriesByPos(this: BaseChart, pos: number): WidgetSeries {
    return (this.series || [])[pos];
  },

  clearSelection: function clearSelection(this: BaseChart): void {
    this._tracker.clearSelection();
  },
});
REFRESH_SERIES_DATA_INIT_ACTION_OPTIONS.forEach((name) => {
  BaseChart.prototype._optionChangesMap[name] = 'REFRESH_SERIES_DATA_INIT';
});

FORCE_RENDER_REFRESH_ACTION_OPTIONS.forEach((name) => {
  BaseChart.prototype._optionChangesMap[name] = 'FORCE_RENDER';
});

REFRESH_SERIES_FAMILIES_ACTION_OPTIONS.forEach((name) => {
  BaseChart.prototype._optionChangesMap[name] = 'REFRESH_SERIES_FAMILIES';
});

BaseChart.addPlugin(exportPlugin);
BaseChart.addPlugin(titlePlugin);
BaseChart.addPlugin(dataSourcePlugin);
BaseChart.addPlugin(tooltipPlugin);
BaseChart.addPlugin(loadingIndicatorPlugin);

// These are charts specifics on using title - they cannot be omitted because of charts custom
// layout.
// eslint-disable-next-line
const { _change_TITLE } = BaseChart.prototype;
BaseChart.prototype._change_TITLE = function (this: BaseChart): void {
  _change_TITLE.call(this);
  this._change(['FORCE_RENDER']);
};
