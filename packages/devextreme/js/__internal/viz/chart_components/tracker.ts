/* eslint-disable no-return-assign */
/* eslint-disable prefer-spread */
/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable no-restricted-globals */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-shadow */

/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable max-classes-per-file */

import { domAdapter } from '@ts/core/dom_adapter';
import { noop as _noop } from '@ts/core/utils/common';
import { each as _each } from '@ts/core/utils/iterator';
import { isDefined } from '@ts/core/utils/type';
import { name as clickEventName } from '@ts/events/click';
import type { EmitterEvent } from '@ts/events/core/emitter';
import eventsEngine from '@ts/events/core/events_engine';
import pointerEvents from '@ts/events/pointer';
import { addNamespace } from '@ts/events/utils/index';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { BaseChart } from '@ts/viz/chart_components/base_chart';
import type { Crosshair } from '@ts/viz/chart_components/crosshair';
import consts from '@ts/viz/components/consts';
import type { Legend } from '@ts/viz/components/legend';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { EventTrigger } from '@ts/viz/core/base_widget.utils';
import type { RendererInstance, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { Bounds } from '@ts/viz/core/types';
import type { WidgetSeries } from '@ts/viz/series/base_series';
import type { TooltipParams, WidgetPoint } from '@ts/viz/series/points/base_point';

import { getDistance, normalizeEnum as _normalizeEnum, pointInCanvas as inCanvas } from '../core/utils';

type LegendInstance = InstanceType<typeof Legend>;

type TrackerEvent = EmitterEvent & { data: { tracker: BaseTracker } };

interface DataNode {
  [key: string]: ThemeValue;
  tagName?: string;
  parentNode?: DataNode | null;
}

interface TrackerOptions {
  renderer: RendererInstance;
  legend: LegendInstance;
  tooltip: TooltipInstance;
  eventTrigger: EventTrigger;
  seriesGroup: SvgElementInstance;
}

interface TrackerSettings {
  chart: BaseChart;
  argumentAxis?: AxisInstance;
  rotated?: boolean;
  crosshair?: InstanceType<typeof Crosshair>;
  stickyHovering?: boolean;
}

interface HoverModeTarget {
  getOptions: () => { hoverMode?: string };
}

const _floor = Math.floor;
const eventsConsts = consts.events;
const statesConsts = consts.states;

const HOVER_STATE = statesConsts.hoverMark;
const NORMAL_STATE = statesConsts.normalMark;

const EVENT_NS = 'dxChartTracker';
const DOT_EVENT_NS = `.${EVENT_NS}`;
const POINTER_ACTION = addNamespace([pointerEvents.down, pointerEvents.move], EVENT_NS);
const LEGEND_CLICK = 'legendClick';
const SERIES_CLICK = 'seriesClick';
const POINT_CLICK = 'pointClick';
const POINT_DATA = 'chart-data-point';
const SERIES_DATA = 'chart-data-series';
const ARG_DATA = 'chart-data-argument';
const DELAY = 10;
const HOLD_TIMEOUT = 300;

const NONE_MODE = 'none';
const ALL_ARGUMENT_POINTS_MODE = 'allargumentpoints';
const INCLUDE_POINTS_MODE = 'includepoints';
const EXLUDE_POINTS_MODE = 'excludepoints';
const LEGEND_HOVER_MODES = [INCLUDE_POINTS_MODE, EXLUDE_POINTS_MODE, NONE_MODE];

function getData(event: TrackerEvent, dataKey: string, tryCheckParent?: boolean): ThemeValue {
  const { target } = event;
  if (target.tagName === 'tspan') {
    return (target.parentNode as DataNode)[dataKey];
  }
  const data = target[dataKey];
  if (tryCheckParent && !isDefined(data)) {
    const getParentData = function (node: DataNode): ThemeValue {
      if (node.parentNode) {
        if (isDefined(node.parentNode[dataKey])) {
          return node.parentNode[dataKey];
        }
        return getParentData(node.parentNode);
      }
      return undefined;
    };
    return getParentData(target);
  }
  return data;
}

function eventCanceled(
  { cancel }: { cancel?: boolean },
  target: { getOptions: () => unknown },
): boolean {
  return cancel || !target.getOptions();
}

function correctLegendHoverMode(mode: string): string {
  if (LEGEND_HOVER_MODES.includes(mode)) {
    return mode;
  }
  return INCLUDE_POINTS_MODE;
}

function correctHoverMode(target: HoverModeTarget): string {
  const mode = target.getOptions().hoverMode;

  return mode === NONE_MODE ? mode : ALL_ARGUMENT_POINTS_MODE;
}

/* eslint-disable @typescript-eslint/method-signature-style */
/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description the chart and pie trackers provide these members as methods or prototype values */
interface BaseTracker {
  _argumentAxis?: AxisInstance;
  _isHolding?: boolean;
  _stickyHovering?: boolean;
  _stuckSeries?: WidgetSeries | null;

  _getCanvas(x: number, y: number): Bounds | null | undefined;
  _hoverArgumentAxis(x: number, y: number, e: TrackerEvent): true | undefined;
  _isPointerOut(canvas: Bounds | null | undefined, point?: WidgetPoint | null): boolean;
  _legendClick(item: ThemeValue, e: TrackerEvent): void;
  _pointClick(point: WidgetPoint, e: TrackerEvent): void;
  _setStuckSeries(
    e: TrackerEvent,
    series: WidgetSeries | undefined,
    x: number,
    y: number,
  ): boolean | undefined;
  _setTimeout(callback: () => void, keeper: unknown): void;
}
/* eslint-enable @typescript-eslint/method-signature-style */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description the chart and pie trackers provide these members as methods or prototype values */
abstract class BaseTracker {
  _argumentIndex?: number;

  _canvases?: Bounds[];

  _chart!: BaseChart;

  _eventTrigger!: EventTrigger;

  _holdTimer?: ReturnType<typeof setTimeout>;

  _hoveredArgument: ThemeValue;

  _hoveredArgumentPoints?: WidgetPoint[] | null;

  _hoveredPoint?: WidgetPoint | null;

  _legend!: LegendInstance;

  _mainCanvas!: Bounds;

  _notifyLegendOnHoverArgument!: boolean;

  _outHandler?: ((e: EmitterEvent) => void) | null;

  _renderer!: RendererInstance;

  _seriesGroup!: SvgElementInstance;

  _storedSeries!: WidgetSeries[];

  _tooltip!: TooltipInstance;

  hoveredPoint?: WidgetPoint | null;

  hoveredSeries?: WidgetSeries | null;

  pointAtShownTooltip?: WidgetPoint | null;

  constructor(options: TrackerOptions) {
    const that = this;
    const data = { tracker: that };

    that._renderer = options.renderer;
    that._legend = options.legend;
    that._tooltip = options.tooltip;
    that._eventTrigger = options.eventTrigger;
    that._seriesGroup = options.seriesGroup;

    options.seriesGroup.off(DOT_EVENT_NS)
      .on(addNamespace(eventsConsts.showPointTooltip, EVENT_NS), data, that._showPointTooltip)
      .on(addNamespace(eventsConsts.hidePointTooltip, EVENT_NS), data, that._hidePointTooltip);

    that._renderer.root.off(DOT_EVENT_NS)
      .on(POINTER_ACTION, data, that._pointerHandler)
      .on(addNamespace(pointerEvents.up, EVENT_NS), () => clearTimeout(that._holdTimer))
      .on(addNamespace(clickEventName, EVENT_NS), data, that._clickHandler);
  }

  abstract _getArgumentHoverMode(): string;

  update(options: TrackerSettings): void {
    this._chart = options.chart;
  }

  updateSeries(series: WidgetSeries[] | null | undefined, resetDecorations: boolean): void {
    const that = this;
    const noHoveredSeries = !(
      series?.some((s) => s === that.hoveredSeries)
      || (that._hoveredPoint && that._hoveredPoint.series)
    );

    if (that._storedSeries !== series) {
      that._storedSeries = series || [];
    }

    if (noHoveredSeries) {
      that._clean();
      that._renderer.initDefsElements();
    }

    if (resetDecorations) {
      that.clearSelection();
      if (!noHoveredSeries) {
        that._hideTooltip(that.pointAtShownTooltip);
        that.clearHover();
      }
    }
  }

  setCanvases(mainCanvas: Bounds, paneCanvases: Bounds[]): void {
    this._mainCanvas = mainCanvas;
    this._canvases = paneCanvases;
  }

  repairTooltip(): void {
    const point = this.pointAtShownTooltip;
    if (!point || !point.series || !point.isVisible()) {
      this._hideTooltip(point, true);
    } else {
      this._showTooltip(point);
    }
  }

  _setHoveredPoint(point: WidgetPoint): void {
    if (point === this._hoveredPoint) {
      return;
    }
    this._releaseHoveredPoint();
    point.hover();
    this._hoveredPoint = point;
  }

  _releaseHoveredPoint(isPointerOut?: boolean): void {
    if (this._hoveredPoint && this._hoveredPoint.getOptions()) {
      this._hoveredPoint.clearHover();
      this._hoveredPoint = null;
      if (this._tooltip.isEnabled()) {
        this._hideTooltip(this._hoveredPoint, false, isPointerOut);
      }
    }
  }

  _setHoveredSeries(series: WidgetSeries, mode?: string): void {
    this._releaseHoveredSeries();
    this._releaseHoveredPoint();
    series.hover(mode);
    this.hoveredSeries = series;
  }

  _releaseHoveredSeries(): void { // hoveredPoint only for T273289
    if (this.hoveredSeries) {
      this.hoveredSeries.clearHover();
      this.hoveredSeries = null;
    }
  }

  clearSelection(): void {
    this._storedSeries.forEach((series) => {
      if (series) {
        series.clearSelection();
        series.getPoints().forEach((point) => { point.clearSelection(); });
      }
    });
  }

  _clean(): void {
    const that = this;
    that.hoveredPoint = null;
    that.hoveredSeries = null;
    that._hoveredArgumentPoints = null;
    that._hideTooltip(that.pointAtShownTooltip);
  }

  clearHover(isPointerOut?: boolean): void {
    this._resetHoveredArgument();
    this._releaseHoveredSeries();
    this._releaseHoveredPoint(isPointerOut);
  }

  _hideTooltip(point?: WidgetPoint | null, silent?: boolean, isPointerOut?: boolean): void {
    const that = this;
    if (!that._tooltip || (point && that.pointAtShownTooltip !== point)) {
      return;
    }
    if (!silent && that.pointAtShownTooltip) {
      that.pointAtShownTooltip = null;
    }
    that._tooltip.hide(!!isPointerOut);
  }

  _showTooltip(point?: WidgetPoint | null): void {
    const that = this;
    let tooltipFormatObject: ThemeValue;
    const eventData = { target: point };

    if (point?.getOptions()) {
      tooltipFormatObject = point.getTooltipFormatObject(
        that._tooltip,
        that._tooltip.isShared() && that._chart.getStackedPoints(point),
      );
      if (
        (!isDefined(tooltipFormatObject.valueText) && !tooltipFormatObject.points)
        || !point.isVisible()
      ) {
        return;
      }

      const coords = point.getTooltipParams(that._tooltip.getLocation()) as TooltipParams;
      const rootOffset = that._renderer.getRootOffset();
      coords.x += rootOffset.left;
      coords.y += rootOffset.top;
      const callback = (result: boolean): void => {
        if (result) {
          that.pointAtShownTooltip = point;
        }
      };
      callback(that._tooltip.show(tooltipFormatObject, coords, eventData, undefined, callback));
    }
  }

  _showPointTooltip(event: TrackerEvent, point: WidgetPoint): void {
    const that = event.data.tracker;
    const pointWithTooltip = that.pointAtShownTooltip;

    if (pointWithTooltip && pointWithTooltip !== point) {
      that._hideTooltip(pointWithTooltip);
    }
    that._showTooltip(point);
  }

  _hidePointTooltip(event: TrackerEvent, point: WidgetPoint): void {
    event.data.tracker._hideTooltip(point, false, true);
  }

  _enableOutHandler(): void {
    if (this._outHandler) {
      return;
    }
    const that = this;
    const handler = function (e: EmitterEvent): void {
      const rootOffset = that._renderer.getRootOffset();
      const x = _floor(e.pageX - rootOffset.left);
      const y = _floor(e.pageY - rootOffset.top);
      if (!inCanvas(that._mainCanvas, x, y) && !that._isCursorOnTooltip(e)) {
        that._pointerOut();
        that._disableOutHandler();
      }
    };

    eventsEngine.on(domAdapter.getDocument(), POINTER_ACTION, handler);
    this._outHandler = handler;
  }

  _isCursorOnTooltip(e: EmitterEvent): boolean {
    return this._tooltip.isEnabled() && this._tooltip.isCursorOnTooltip(e.pageX, e.pageY);
  }

  _disableOutHandler(): void {
    if (this._outHandler) {
      eventsEngine.off(domAdapter.getDocument(), POINTER_ACTION, this._outHandler);
    }
    this._outHandler = null;
  }

  stopCurrentHandling(): void {
    this._pointerOut(true);
  }

  _pointerOut(force?: boolean): void {
    this.clearHover(true);
    if (force || this._tooltip.isEnabled()) {
      this._hideTooltip(this.pointAtShownTooltip, false, true);
    }
  }

  _triggerLegendClick(
    eventArgs: { target: WidgetSeries; event: TrackerEvent; cancel?: boolean },
    elementClick: string,
  ): void {
    const eventTrigger = this._eventTrigger;

    eventTrigger(LEGEND_CLICK, eventArgs, () => {
      if (!eventCanceled(eventArgs, eventArgs.target)) {
        eventTrigger(elementClick, eventArgs);
      }
    });
  }

  _hoverLegendItem(x: number, y: number): void {
    const that = this;
    const item = that._legend.getItemByCoord(x, y);
    let series: WidgetSeries;
    const legendHoverMode = correctLegendHoverMode(that._legend.getOptions().hoverMode);

    if (item) {
      series = that._storedSeries[Number(item.id)];
      if (!series.isHovered() || series.lastHoverMode !== legendHoverMode) {
        that._setHoveredSeries(series, legendHoverMode);
      }
      if (that._tooltip.isEnabled()) {
        that._hideTooltip(that.pointAtShownTooltip);
      }
    } else {
      that.clearHover();
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by overrides
  _processArgumentHoveredPoint(argument: ThemeValue, argumentIndex?: number): void {
    this._releaseHoveredPoint();
  }

  _hoverArgument(argument: ThemeValue, argumentIndex?: number): void {
    const that = this;
    const hoverMode = that._getArgumentHoverMode();

    if (isDefined(argument)) {
      this._processArgumentHoveredPoint(argument, argumentIndex);

      that._hoveredArgument = argument;
      that._argumentIndex = argumentIndex;
      that._notifySeries({
        action: 'pointHover',
        notifyLegend: that._notifyLegendOnHoverArgument,
        target: {
          argument,
          fullState: HOVER_STATE,
          argumentIndex,
          getOptions(): { hoverMode: string } {
            return { hoverMode };
          },
        },
      });
    }
  }

  _resetHoveredArgument(): void {
    const that = this;
    let hoverMode: string;

    if (isDefined(that._hoveredArgument)) {
      hoverMode = that._getArgumentHoverMode();
      that._notifySeries({
        action: 'clearPointHover',
        notifyLegend: that._notifyLegendOnHoverArgument,
        target: {
          fullState: NORMAL_STATE,
          argumentIndex: that._argumentIndex,
          argument: that._hoveredArgument,
          getOptions(): { hoverMode: string } {
            return { hoverMode };
          },
        },
      });
      that._hoveredArgument = null;
    }
  }

  _notifySeries(data: Parameters<WidgetSeries['notify']>[0]): void {
    this._storedSeries.forEach((series) => {
      series.notify(data);
    });
  }

  _pointerHandler(e: TrackerEvent): void {
    const that: BaseTracker = e.data.tracker;
    const rootOffset = that._renderer.getRootOffset();
    const x = _floor(e.pageX - rootOffset.left);
    const y = _floor(e.pageY - rootOffset.top);
    const canvas = that._getCanvas(x, y);
    let series = getData(e, SERIES_DATA);
    let point = getData(e, POINT_DATA) || series?.getPointByCoord(x, y);

    that._isHolding = false;
    clearTimeout(that._holdTimer);
    if (e.type === pointerEvents.down) {
      that._holdTimer = setTimeout(() => that._isHolding = true, HOLD_TIMEOUT);
    }

    if (point && !point.getMarkerVisibility()) {
      point = undefined;
    }
    that._enableOutHandler();

    if (that._legend.coordsIn(x, y)) {
      that._hoverLegendItem(x, y);
      return;
    }

    if (that.hoveredSeries && that.hoveredSeries !== that._stuckSeries) {
      that._releaseHoveredSeries();
    }

    if (that._hoverArgumentAxis(x, y, e)) {
      return;
    }

    if (that._isPointerOut(canvas, point)) {
      that._pointerOut();
    }

    if (!canvas && !point) {
      return;
    }

    if (series && !point) {
      point = series.getNeighborPoint(x, y);
      if (!that._stickyHovering && point && !point.coordsIn(x, y)) {
        point = null;
      }
      if (series !== that.hoveredSeries) {
        that._setTimeout(() => {
          that._setHoveredSeries(series);
          that._setStuckSeries(e, series, x, y);
          that._pointerComplete(point, x, y);
        }, series);
        return;
      }
    } else if (point) {
      if (e.type !== pointerEvents.move && e.pointerType !== 'touch') {
        return;
      }
      if (that.hoveredSeries) {
        that._setTimeout(() => that._pointerOnPoint(point, x, y, e), point);
      } else {
        that._pointerOnPoint(point, x, y, e);
      }
      return;
    } else if (that._setStuckSeries(e, undefined, x, y) && that._stickyHovering) {
      series = that._stuckSeries;
      point = series.getNeighborPoint(x, y);
      that._releaseHoveredSeries();
      if (point?.getMarkerVisibility()) {
        that._setHoveredPoint(point);
      }
    } else if (!that._stickyHovering) {
      that._pointerOut();
    }

    that._pointerComplete(point, x, y);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by overrides
  _pointerOnPoint(point: WidgetPoint, x: number, y: number, e?: TrackerEvent): void {
    this._resetHoveredArgument();
    this._setHoveredPoint(point);
    this._pointerComplete(point, x, y);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by overrides
  _pointerComplete(point?: WidgetPoint | null, x?: number, y?: number): void {
    if (this.pointAtShownTooltip !== point && this._tooltip.isEnabled()) {
      this._showTooltip(point);
    }
  }

  _clickHandler(e: TrackerEvent): void {
    const that: BaseTracker = e.data.tracker;

    if (that._isHolding) {
      return;
    }

    const rootOffset = that._renderer.getRootOffset();
    const x = _floor(e.pageX - rootOffset.left);
    const y = _floor(e.pageY - rootOffset.top);
    let point = getData(e, POINT_DATA);
    const series = that._stuckSeries || getData(e, SERIES_DATA) || point?.series;
    const axis = that._argumentAxis;

    if (that._legend.coordsIn(x, y)) {
      const item = that._legend.getItemByCoord(x, y);
      if (item) {
        that._legendClick(item, e);
      }
    } else if (axis?.coordsIn(x, y)) {
      const argument = getData(e, ARG_DATA, true);
      if (isDefined(argument)) {
        that._eventTrigger('argumentAxisClick', { argument, event: e });
      }
    } else if (series) {
      point = point || series.getPointByCoord(x, y);
      if (point?.getMarkerVisibility()) {
        that._pointClick(point, e);
      } else if (getData(e, SERIES_DATA)) {
        that._eventTrigger(SERIES_CLICK, { target: series, event: e });
      }
    }
  }

  dispose(): void {
    const that = this;
    that._disableOutHandler();
    that._renderer.root.off(DOT_EVENT_NS);
    that._seriesGroup.off(DOT_EVENT_NS);
  }
}

export class ChartTracker extends BaseTracker {
  _argumentAxis!: AxisInstance;

  _axisHoverEnabled?: boolean;

  _crosshair?: InstanceType<typeof Crosshair>;

  _hoverTimeout?: ReturnType<typeof setTimeout> | null;

  _rotated?: boolean;

  _timeoutKeeper: unknown;

  _pointClick(point: WidgetPoint, event: TrackerEvent): void {
    const that = this;
    const eventTrigger = that._eventTrigger;
    const { series } = point;
    const eventArgs: { target: WidgetPoint; event: TrackerEvent; cancel?: boolean } = {
      target: point,
      event,
    };

    eventTrigger(POINT_CLICK, eventArgs, () => {
      if (!eventCanceled(eventArgs, series)) {
        eventTrigger(SERIES_CLICK, { target: series, event });
      }
    });
  }

  update(options: TrackerSettings): void {
    const that = this;
    super.update(options);
    that._argumentAxis = options.argumentAxis || ({} as AxisInstance);
    that._axisHoverEnabled = that._argumentAxis
      && _normalizeEnum(that._argumentAxis.getOptions().hoverMode) === ALL_ARGUMENT_POINTS_MODE;
    that._rotated = options.rotated;
    that._crosshair = options.crosshair;
    that._stickyHovering = options.stickyHovering;
  }

  _getCanvas(x: number, y: number): Bounds | null {
    const that = this;
    const canvases = that._canvases || [];
    for (const c of canvases) {
      if (inCanvas(c, x, y)) {
        return c;
      }
    }
    return null;
  }

  _isPointerOut(canvas: Bounds | null | undefined, point?: WidgetPoint | null): boolean {
    return !canvas && !!this._stuckSeries && point?.series !== this._stuckSeries;
  }

  _hideCrosshair(): void {
    this._crosshair?.hide();
  }

  _moveCrosshair(point: WidgetPoint | null | undefined, x: number, y: number): void {
    if (this._crosshair && point?.isVisible()) {
      this._crosshair.show({ point, x, y });
    }
  }

  _clean(): void {
    const that = this;
    super._clean();
    that._resetTimer();
    that._stuckSeries = null;
  }

  _getSeriesForShared(x: number, y: number): WidgetSeries | undefined {
    const that = this;
    const points: WidgetPoint[] = [];
    let point = null as WidgetPoint | null;
    let distance = Infinity;

    if (that._tooltip.isShared() && !that.hoveredSeries) {
      _each(that._storedSeries, (_, series) => {
        const point = series.getNeighborPoint(x, y);
        if (point) {
          points.push(point);
        }
      });
      _each(points, (_, p) => {
        const coords = p.getCrosshairData(x, y);
        const d = getDistance(x, y, Number(coords.x), Number(coords.y));
        if (d < distance) {
          point = p;
          distance = d;
        }
      });
    }
    return point?.series;
  }

  _setTimeout(callback: () => void, keeper: unknown): void {
    const that = this;
    if (that._timeoutKeeper !== keeper) {
      that._resetTimer();
      that._hoverTimeout = setTimeout(() => {
        callback();
        that._timeoutKeeper = null;
      }, DELAY);
      that._timeoutKeeper = keeper;
    }
  }

  _resetTimer(): void {
    clearTimeout(this._hoverTimeout ?? undefined);
    this._timeoutKeeper = null;
    this._hoverTimeout = null;
  }

  _stopEvent(e: TrackerEvent): void {
    if (!isDefined(e.cancelable) || e.cancelable) {
      e.preventDefault();
      e.stopPropagation(); // T249548
    }
  }

  _setStuckSeries(
    e: TrackerEvent,
    series: WidgetSeries | undefined,
    x: number,
    y: number,
  ): boolean {
    if (e.pointerType !== 'mouse') {
      this._stuckSeries = null;
    } else {
      this._stuckSeries = (series || this._stuckSeries) || this._getSeriesForShared(x, y);
    }
    return !!this._stuckSeries;
  }

  _pointerOut(force?: boolean): void {
    const that = this;
    that._stuckSeries = null;
    that._hideCrosshair();
    that._resetTimer();
    super._pointerOut(force);
  }

  _hoverArgumentAxis(x: number, y: number, e: TrackerEvent): true | undefined {
    const that = this;
    that._resetHoveredArgument();
    if (that._axisHoverEnabled && that._argumentAxis.coordsIn(x, y)) {
      that._hoverArgument(getData(e, ARG_DATA, true));
      return true;
    }
    return undefined;
  }

  _pointerComplete(point: WidgetPoint | null | undefined, x: number, y: number): void {
    const that = this;
    if (that.hoveredSeries) {
      that.hoveredSeries.updateHover(x, y);
    }
    that._resetTimer();
    that._moveCrosshair(point, x, y);
    super._pointerComplete(point);
  }

  _legendClick(item: ThemeValue, e: TrackerEvent): void {
    const series = this._storedSeries[item.id];
    this._triggerLegendClick({ target: series, event: e }, SERIES_CLICK);
  }

  _hoverLegendItem(x: number, y: number): void {
    this._stuckSeries = null;
    this._hideCrosshair();
    super._hoverLegendItem(x, y);
  }

  _pointerOnPoint(point: WidgetPoint, x: number, y: number, e: TrackerEvent): void {
    this._setStuckSeries(e, point.series, x, y);
    this._releaseHoveredSeries();
    super._pointerOnPoint(point, x, y, e);
  }

  _getArgumentHoverMode(): string {
    return correctHoverMode(this._argumentAxis);
  }

  dispose(): void {
    this._resetTimer();
    super.dispose();
  }
}

Object.assign(ChartTracker.prototype, {
  /// #DEBUG
  __trackerDelay: DELAY,
  /// #ENDDEBUG

  _notifyLegendOnHoverArgument: false,
});

export class PieTracker extends BaseTracker {
  _isPointerOut(_: Bounds | null | undefined, point?: WidgetPoint | null): boolean {
    return !point;
  }

  _legendClick(item: ThemeValue, e: TrackerEvent): void {
    const that = this;
    const points: WidgetPoint[] = [];

    that._storedSeries.forEach((s) => points.push.apply(
      points,
      s.getPointsByKeys(item.argument, item.argumentIndex),
    ));
    that._eventTrigger(LEGEND_CLICK, { target: item.argument, points, event: e });
  }

  _pointClick(point: WidgetPoint, e: TrackerEvent): void {
    this._eventTrigger(POINT_CLICK, { target: point, event: e });
  }

  _hoverLegendItem(x: number, y: number): void {
    const that = this;
    const item = that._legend.getItemByCoord(x, y);

    if (item && that._hoveredArgument !== item.argument) {
      that._resetHoveredArgument();
      that._hoverArgument(item.argument, item.argumentIndex);
    } else if (!item) {
      that.clearHover();
    }
  }

  _getArgumentHoverMode(): string {
    return correctHoverMode(this._legend);
  }

  _processArgumentHoveredPoint(argument: ThemeValue, argumentIndex?: number): void {
    const points = this._storedSeries.flatMap<WidgetPoint>(
      (series) => series.getPointsByKeys(argument, argumentIndex),
    );

    if (points.length === 1) {
      this._setHoveredPoint(points[0]);
    } else {
      this._releaseHoveredPoint();
    }
  }
}

Object.assign(PieTracker.prototype, {
  _hoverArgumentAxis: _noop,

  _setStuckSeries: _noop,

  _getCanvas: _noop,

  _notifyLegendOnHoverArgument: true,
});
