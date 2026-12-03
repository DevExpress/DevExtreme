import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import type { EmitterEvent, EmitterEventPointer } from '@ts/events/core/emitter';
import { name as wheelEvent } from '@ts/events/core/wheel';
import {
  end as dragEventEnd,
  move as dragEventMove,
  start as dragEventStart,
} from '@ts/events/drag';
import { exportNames as transformEvents } from '@ts/events/transform';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { XYAxis } from '@ts/viz/axes/xy_axes';
import type Chart from '@ts/viz/chart';
import type { ZoomAndPanOptions } from '@ts/viz/components/chart_theme_manager';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type BaseWidget from '@ts/viz/core/base_widget';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { BBox, Canvas, Coords } from '@ts/viz/core/types';
import { getVizRangeObject, normalizeEnum } from '@ts/viz/core/utils';
import type { Translator2DInstance, ZoomResult } from '@ts/viz/translators/translator2d';

interface ViewportZoom extends Partial<ZoomResult> {
  zoomed: boolean;
  deltaTranslate?: number;
  enabled?: boolean;
}

type ZoomAction = 'pan' | 'zoom';

type CoordField = 'x' | 'y';

interface ActionData {
  fallback?: boolean;
  cancel?: boolean;
  action?: ZoomAction | null;
  curAxisRect?: BBox | 0;
  valueAxes: AxisInstance[];
  offset: Coords;
  center: Coords;
  startCenter?: Coords;
  startCoords?: Coords;
  rect?: SvgElementInstance;
}

type ZoomActionData = ActionData & {
  curAxisRect: BBox;
  startCoords: Coords;
  rect: SvgElementInstance;
};

type ZoomEvent = Omit<EmitterEvent, 'cancelable'> & {
  offset?: Coords;
  scale?: number;
  deltaScale?: number;
  delta?: number;
  cancelable?: boolean;
  _cancelPreventDefault?: boolean;
  scrollRange?: { startValue: ThemeValue; endValue: ThemeValue };
  pointers?: EmitterEventPointer[];
};

type DragEvent = ZoomEvent & { offset: Coords };

type PinchEvent = ZoomEvent & { pointers: EmitterEventPointer[]; scale: number };

type OffsetCalc<TEvent extends ZoomEvent> = (
  e: TEvent,
  actionData: ActionData,
  coordField: CoordField,
  scale: number,
) => number;

type RangeGetter = (axis: AxisInstance) => ThemeValue;

interface ZoomRangeArgs {
  scale: number;
  translator: Translator2DInstance;
  axis: AxisInstance;
}

interface CancelableEvent {
  originalEvent?: CancelableEvent;
  cancelable?: boolean;
  cancel?: boolean;
}

interface ZoomAndPan {
  options?: ZoomAndPanOptions;
  actionData?: ActionData | null;
  skipEvent?: boolean;
  dragStartHandler: (e: DragEvent) => void;
  dragHandler: (e: DragEvent) => void;
  dragEndHandler: (e: DragEvent) => void;
  pinchStartHandler: (e: PinchEvent) => void;
  pinchHandler: (e: PinchEvent) => void;
  pinchEndHandler: (e: PinchEvent) => void;
  mouseWheelHandler: (e: ZoomEvent) => void;
  cleanup: () => void;
  setup: (options: ZoomAndPanOptions) => void;
  panningVisualRangeEnabled: () => boolean;
}

type ZoomAndPanHost = Chart & {
  _zoomAndPan: ZoomAndPan;
  _setupZoomAndPan: () => void;
};

const EVENTS_NS = '.zoomAndPanNS';

const DRAG_START_EVENT_NAME = dragEventStart + EVENTS_NS;
const DRAG_EVENT_NAME = dragEventMove + EVENTS_NS;
const DRAG_END_EVENT_NAME = dragEventEnd + EVENTS_NS;

// eslint-disable-next-line spellcheck/spell-checker
const PINCH_START_EVENT_NAME = transformEvents.pinchstart + EVENTS_NS;
const PINCH_EVENT_NAME = transformEvents.pinch + EVENTS_NS;
// eslint-disable-next-line spellcheck/spell-checker
const PINCH_END_EVENT_NAME = transformEvents.pinchend + EVENTS_NS;

const SCROLL_BAR_START_EVENT_NAME = `dxc-scroll-start${EVENTS_NS}`;
const SCROLL_BAR_MOVE_EVENT_NAME = `dxc-scroll-move${EVENTS_NS}`;
const SCROLL_BAR_END_EVENT_NAME = `dxc-scroll-end${EVENTS_NS}`;

const GESTURE_TIMEOUT = 300;
const MIN_DRAG_DELTA = 5;
export const SCROLL_PREVENTION_TIMEOUT = 500;

function canvasToRect(canvas: Canvas): BBox {
  return {
    x: canvas.left,
    y: canvas.top,
    width: canvas.width - canvas.left - canvas.right,
    height: canvas.height - canvas.top - canvas.bottom,
  };
}

function checkCoords(rect: BBox, coords: Coords): boolean {
  const { x } = coords;
  const { y } = coords;
  return x >= rect.x && x <= (rect.width + rect.x)
        && y >= rect.y && y <= (rect.height + rect.y);
}

function sortAxes(axes: AxisInstance[], onlyAxisToNotify?: AxisInstance | null): AxisInstance[] {
  let sortedAxes = axes;
  if (onlyAxisToNotify) {
    sortedAxes = sortedAxes.sort((a, b) => {
      if (a === onlyAxisToNotify) {
        return -1;
      }
      if (b === onlyAxisToNotify) {
        return 1;
      }
      return 0;
    });
  }

  return sortedAxes;
}

function getFilteredAxes(axes: AxisInstance[]): AxisInstance[] {
  return axes.filter((a) => !a.getTranslator().getBusinessRange().isEmpty());
}

function isAxisAvailablePanning(axes: AxisInstance[]): boolean {
  return axes.some((axis) => !axis.isExtremePosition(false) || !axis.isExtremePosition(true));
}

function axisZoom(
  axis: AxisInstance,
  onlyAxisToNotify: AxisInstance | null | undefined,
  getRange: RangeGetter,
  getParameters: (silent: boolean) => { start: boolean; end: boolean },
  actionField: ZoomAction,
  scale: number,
  e: ZoomEvent,
): { stopInteraction: boolean; result: ReturnType<AxisInstance['handleZooming']> } {
  const silent = !!onlyAxisToNotify && (axis !== onlyAxisToNotify);
  const range = getRange(axis);

  const { stopInteraction, correctedRange } = axis.checkZoomingLowerLimitOvercome(
    actionField,
    scale,
    range,
  );

  const result = axis.handleZooming(
    stopInteraction ? null : correctedRange,
    getParameters(silent),
    e,
    actionField,
  );
  if (stopInteraction) {
    axis.handleZoomEnd();
  }
  return { stopInteraction, result };
}

function zoomAxes<TParams extends object>(
  e: ZoomEvent,
  axes: AxisInstance[],
  getRange: (params: ZoomRangeArgs & TParams) => () => ThemeValue,
  zoom: boolean,
  params: TParams,
  onlyAxisToNotify?: AxisInstance,
): boolean {
  const sortedAxes = sortAxes(axes, onlyAxisToNotify);
  let zoomStarted = false;
  const getParameters = (silent: boolean): { start: boolean; end: boolean } => ({
    start: !!silent,
    end: !!silent,
  });
  getFilteredAxes(sortedAxes).some((axis) => {
    const translator = axis.getTranslator();
    const scale = translator.getMinScale(zoom);
    const {
      stopInteraction,
      result,
    } = axisZoom(axis, onlyAxisToNotify, getRange({
      scale, translator, axis, ...params,
    }), getParameters, 'zoom', scale, e);
    zoomStarted = !stopInteraction;
    return onlyAxisToNotify && result.isPrevented;
  });

  return zoomStarted;
}

function cancelEvent(e: CancelableEvent): void {
  if (e.originalEvent) {
    cancelEvent(e.originalEvent);
  }
  if (e.cancelable !== false) {
    e.cancel = true;
  }
}

export default {
  name: 'zoom_and_pan',
  init(this: ZoomAndPanHost): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const chart = this;
    const renderer = this._renderer;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let lastWheelTimer: number | undefined;

    function getAxesCopy(zoomAndPan: ZoomAndPan, actionField: ZoomAction): AxisInstance[] {
      let axes: AxisInstance[] = [];
      const options = zoomAndPan.options as ZoomAndPanOptions;
      const actionData = zoomAndPan.actionData as ActionData;
      if (options.argumentAxis[actionField]) {
        axes.push(chart.getArgumentAxis());
      }
      if (options.valueAxis[actionField]) {
        axes = axes.concat(actionData.valueAxes);
      }
      return axes;
    }

    function startAxesViewportChanging(
      zoomAndPan: ZoomAndPan,
      actionField: ZoomAction,
      e: ZoomEvent,
    ): void {
      const axes = getAxesCopy(zoomAndPan, actionField);

      if (getFilteredAxes(axes).some(
        (axis) => axis.handleZooming(null, { end: true }, e, actionField).isPrevented,
      )) {
        cancelEvent(e);
      }
    }

    function axesViewportChanging<TEvent extends ZoomEvent>(
      zoomAndPan: ZoomAndPan,
      actionField: ZoomAction,
      e: TEvent,
      offsetCalc: OffsetCalc<TEvent>,
      centerCalc: (e: TEvent) => Coords,
    ): boolean | undefined {
      function zoomAxesViewport(
        axes: AxisInstance[],
        criteria: boolean,
        coordField: CoordField,
        zoomEvent: TEvent,
        actionData: ActionData,
      ): ViewportZoom {
        let zoom: ViewportZoom = { zoomed: false };
        if (criteria) {
          getFilteredAxes(axes).forEach((axis) => {
            const options = axis.getOptions();
            const viewport = axis.visualRange();
            const scale = axis.getTranslator().getEventScale(zoomEvent);
            const translate = -offsetCalc(zoomEvent, actionData, coordField, scale);
            zoom = extend(
              true,
              zoom,
              axis.getTranslator().zoom(translate, scale, axis.getZoomBounds()),
            );
            let pannedRange = getVizRangeObject([zoom.min, zoom.max]);
            if (actionField === 'pan' && scale === 1) {
              pannedRange = axis.adjustPannedRange(pannedRange);
            }
            const range = axis.adjustRange(pannedRange);
            const { stopInteraction, correctedRange } = axis.checkZoomingLowerLimitOvercome(
              actionField,
              scale,
              range,
            );

            if (!isDefined(viewport)
                          || viewport.startValue.valueOf() !== correctedRange.startValue.valueOf()
                          || viewport.endValue.valueOf() !== correctedRange.endValue.valueOf()) {
              axis.handleZooming(
                stopInteraction ? null : correctedRange,
                { start: true, end: true },
                zoomEvent,
                actionField,
              );
              if (!stopInteraction) {
                zoom.zoomed = true;
                // extend() above has copied the translator's zoom result into zoom
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                zoom.deltaTranslate = translate - zoom.translate!;
              }
            } else if (zoomEvent.pointerType === 'touch' && options.type === 'discrete') {
              const isMinPosition = axis.isExtremePosition(false);
              const isMaxPosition = axis.isExtremePosition(true);
              const zoomInEnabled = scale > 1 && !stopInteraction;
              const zoomOutEnabled = scale < 1 && (!isMinPosition || !isMaxPosition);
              const panningEnabled = scale === 1
                && !(
                  (isMinPosition
                    && ((translate < 0 && !options.inverted)
                      || (translate > 0 && options.inverted)))
                  || (isMaxPosition
                    && ((translate > 0 && !options.inverted)
                      || (translate < 0 && options.inverted)))
                );
              zoom.enabled = zoomInEnabled || zoomOutEnabled || panningEnabled;
            }
          });
        }
        return zoom;
      }

      function storeOffset(
        zoomEvent: TEvent,
        actionData: ActionData,
        zoom: Partial<ViewportZoom>,
        coordField: CoordField,
      ): void {
        if (zoom.zoomed) {
          actionData.offset[coordField] = (zoomEvent.offset
            ? zoomEvent.offset[coordField]
            : actionData.offset[coordField]) + Number(zoom.deltaTranslate);
        }
      }

      function storeCenter(
        center: Coords,
        actionData: ActionData,
        zoom: Partial<ViewportZoom>,
        coordField: CoordField,
      ): void {
        if (zoom.zoomed) {
          actionData.center[coordField] = center[coordField] + Number(zoom.deltaTranslate);
        }
      }

      const rotated = chart.option('rotated');
      const actionData = zoomAndPan.actionData as ActionData;
      const options = zoomAndPan.options as ZoomAndPanOptions;
      let argZoom: Partial<ViewportZoom> = {};
      let valZoom: Partial<ViewportZoom> = {};

      if (!actionData.fallback) {
        argZoom = zoomAxesViewport(chart._argumentAxes, options.argumentAxis[actionField], rotated ? 'y' : 'x', e, actionData);
        valZoom = zoomAxesViewport(actionData.valueAxes, options.valueAxis[actionField], rotated ? 'x' : 'y', e, actionData);
        chart._requestChange(['VISUAL_RANGE']);
        storeOffset(e, actionData, argZoom, rotated ? 'y' : 'x');
        storeOffset(e, actionData, valZoom, rotated ? 'x' : 'y');
      }

      const center = centerCalc(e);
      storeCenter(center, actionData, argZoom, rotated ? 'y' : 'x');
      storeCenter(center, actionData, valZoom, rotated ? 'x' : 'y');
      if (!argZoom.zoomed && !valZoom.zoomed) {
        actionData.center = center;
      }
      return argZoom.zoomed || valZoom.zoomed || actionData.fallback
        || argZoom.enabled || valZoom.enabled;
    }

    function finishAxesViewportChanging<TEvent extends ZoomEvent>(
      zoomAndPan: ZoomAndPan,
      actionField: ZoomAction,
      e: TEvent,
      offsetCalc: OffsetCalc<TEvent>,
    ): void {
      function finishAxesZoom(
        axes: AxisInstance[],
        coordField: CoordField,
        actionData: ActionData,
        onlyAxisToNotify?: AxisInstance,
      ): boolean {
        let zoomStarted = false;
        const scale = e.scale || 1;
        const getRange = (axis: AxisInstance): ThemeValue => {
          const zoom = axis
            .getTranslator()
            .zoom(-offsetCalc(e, actionData, coordField, scale), scale, axis.getZoomBounds());
          const range = { startValue: zoom.min, endValue: zoom.max };

          return actionField === 'pan' && scale === 1 ? axis.adjustPannedRange(range) : range;
        };
        const getParameters = (silent: boolean): { start: boolean; end: boolean } => ({
          start: true,
          end: silent,
        });
        getFilteredAxes(axes).forEach((axis) => {
          zoomStarted = !axisZoom(
            axis,
            onlyAxisToNotify,
            getRange,
            getParameters,
            actionField,
            scale,
            e,
          ).stopInteraction;
        });
        return zoomStarted;
      }

      const rotated = chart.option('rotated');
      const actionData = zoomAndPan.actionData as ActionData;
      const options = zoomAndPan.options as ZoomAndPanOptions;
      let zoomStarted: boolean | number = true;

      if (actionData.fallback) {
        const argumentAxesZoomed = options.argumentAxis[actionField]
          && finishAxesZoom(chart._argumentAxes, rotated ? 'y' : 'x', actionData, chart.getArgumentAxis());
        const valueAxesZoomed = options.valueAxis[actionField]
          && finishAxesZoom(actionData.valueAxes, rotated ? 'x' : 'y', actionData);
        zoomStarted = argumentAxesZoomed || valueAxesZoomed;
      } else {
        const axes = getAxesCopy(zoomAndPan, actionField);

        getFilteredAxes(axes).forEach((axis) => {
          axis.handleZooming(null, { start: true }, e, actionField);
        });
        zoomStarted = axes.length;
      }
      if (zoomStarted) {
        chart._requestChange(['VISUAL_RANGE']);
      }
    }

    function panArgumentAxisToThumb(
      e: ZoomEvent,
      scrollRange: { startValue: ThemeValue; endValue: ThemeValue },
    ): void {
      const axes = getFilteredAxes(chart._argumentAxes);
      const getRange = (axis: AxisInstance): ThemeValue => {
        const range = getVizRangeObject([scrollRange.startValue, scrollRange.endValue]);
        const bounds = axis.getZoomBounds();
        let anchor: 'start' | 'end' = axis.getTranslator().isInverted() ? 'end' : 'start';

        if (range.endValue >= bounds.endValue) {
          anchor = 'end';
        } else if (range.startValue <= bounds.startValue) {
          anchor = 'start';
        }

        return axis.adjustRange(axis.adjustPannedRange(range, anchor));
      };

      axes.forEach((axis) => axisZoom(axis, null, getRange, () => ({ start: true, end: true }), 'pan', 1, e));

      if (axes.length) {
        chart._requestChange(['VISUAL_RANGE']);
      }
    }

    function prepareActionData(coords: Coords, action?: ZoomAction | null): ActionData {
      const axes = chart._argumentAxes.filter(
        (axis) => checkCoords(canvasToRect(axis.getCanvas()), coords),
      );

      return {
        fallback: chart._lastRenderingTime > GESTURE_TIMEOUT,
        cancel: !axes.length || !isDefined(action),
        action,
        curAxisRect: axes.length && canvasToRect(axes[0].getCanvas()),
        valueAxes: (
          axes.length
          && chart._valueAxes.filter((axis) => checkCoords(canvasToRect(axis.getCanvas()), coords))
        ) as AxisInstance[],
        offset: { x: 0, y: 0 },
        center: coords,
        startCenter: coords,
      };
    }

    function getPointerCoord(rect: BBox, e: ZoomEvent): Coords {
      const rootOffset = renderer.getRootOffset();
      return {
        x: Math.min(Math.max(e.pageX - rootOffset.left, rect.x), rect.width + rect.x),
        y: Math.min(Math.max(e.pageY - rootOffset.top, rect.y), rect.height + rect.y),
      };
    }

    function calcCenterForPinch(e: PinchEvent): Coords {
      const rootOffset = renderer.getRootOffset();
      const x1 = e.pointers[0].pageX;
      const x2 = e.pointers[1].pageX;
      const y1 = e.pointers[0].pageY;
      const y2 = e.pointers[1].pageY;
      return {
        x: Math.min(x1, x2) + Math.abs(x2 - x1) / 2 - rootOffset.left,
        y: Math.min(y1, y2) + Math.abs(y2 - y1) / 2 - rootOffset.top,
      };
    }

    function calcCenterForDrag(e: ZoomEvent): Coords {
      const rootOffset = renderer.getRootOffset();
      return {
        x: e.pageX - rootOffset.left,
        y: e.pageY - rootOffset.top,
      };
    }

    function calcOffsetForDrag(
      e: DragEvent,
      actionData: ActionData,
      coordField: CoordField,
    ): number {
      return e.offset[coordField] - actionData.offset[coordField];
    }

    function setLastWheelTimer(): void {
      clearTimeout(lastWheelTimer);
      // eslint-disable-next-line no-restricted-globals -- blocks page scroll after a wheel zoom
      lastWheelTimer = setTimeout(() => {
        lastWheelTimer = undefined;
      }, SCROLL_PREVENTION_TIMEOUT) as unknown as number;
    }

    function preventDefaults(e: ZoomEvent, stopChartHandler = true): void {
      if (e.cancelable !== false) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (stopChartHandler) {
        chart._stopCurrentHandling();
      }
    }

    const zoomAndPan: ZoomAndPan = {
      dragStartHandler(e): void {
        const options = zoomAndPan.options as ZoomAndPanOptions;
        const isTouch = e.pointerType === 'touch';
        const wantPan = options.argumentAxis.pan || options.valueAxis.pan;
        const wantZoom = options.argumentAxis.zoom || options.valueAxis.zoom;
        const panKeyPressed = isDefined(options.panKey)
          && e[`${normalizeEnum(options.panKey)}Key` as 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'];
        const { dragToZoom } = options;

        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let action: ZoomAction | null | undefined;

        e._cancelPreventDefault = true;
        if (isTouch) {
          if (options.allowTouchGestures && wantPan) {
            const cancelPanning = !zoomAndPan.panningVisualRangeEnabled() || zoomAndPan.skipEvent;
            action = cancelPanning ? null : 'pan';
          }
        } else if ((dragToZoom && wantPan && panKeyPressed) || (!dragToZoom && wantPan)) {
          action = 'pan';
        } else if (dragToZoom && wantZoom) {
          action = 'zoom';
        }

        const actionData = prepareActionData(calcCenterForDrag(e), action);
        if (actionData.cancel) {
          zoomAndPan.skipEvent = false;
          if (e.cancelable !== false) {
            e.cancel = true;
          }
          return;
        }
        zoomAndPan.actionData = actionData;

        if (action === 'zoom') {
          actionData.startCoords = getPointerCoord(actionData.curAxisRect as BBox, e);
          actionData.rect = renderer
            .rect(0, 0, 0, 0)
            .attr(options.dragBoxStyle)
            .append(renderer.root);
        } else {
          startAxesViewportChanging(zoomAndPan, 'pan', e);
        }
      },
      dragHandler(e): void {
        const rotated = chart.option('rotated');
        const options = zoomAndPan.options as ZoomAndPanOptions;
        const { actionData } = zoomAndPan;
        const isTouch = e.pointerType === 'touch';
        e._cancelPreventDefault = true;

        if (!actionData || (isTouch && !zoomAndPan.panningVisualRangeEnabled())) {
          return;
        }

        if (actionData.action === 'zoom') {
          preventDefaults(e);

          const { curAxisRect: curCanvas, startCoords } = actionData as ZoomActionData;
          const curCoords = getPointerCoord(curCanvas, e);
          const zoomArg = options.argumentAxis.zoom;
          const zoomVal = options.valueAxis.zoom;

          const rect = {
            x: Math.min(startCoords.x, curCoords.x),
            y: Math.min(startCoords.y, curCoords.y),
            width: Math.abs(startCoords.x - curCoords.x),
            height: Math.abs(startCoords.y - curCoords.y),
          };

          if (!zoomArg || !zoomVal) {
            if ((!zoomArg && !rotated) || (!zoomVal && rotated)) {
              rect.x = curCanvas.x;
              rect.width = curCanvas.width;
            } else {
              rect.y = curCanvas.y;
              rect.height = curCanvas.height;
            }
          }

          (actionData as ZoomActionData).rect.attr(rect);
        } else if (actionData.action === 'pan') {
          axesViewportChanging(zoomAndPan, 'pan', e, calcOffsetForDrag, (dragEvent) => dragEvent.offset);
          const deltaOffsetY = Math.abs(e.offset.y - actionData.offset.y);
          const deltaOffsetX = Math.abs(e.offset.x - actionData.offset.x);
          if (
            isTouch
            && ((deltaOffsetY > MIN_DRAG_DELTA && deltaOffsetY > Math.abs(actionData.offset.x))
              || (deltaOffsetX > MIN_DRAG_DELTA && deltaOffsetX > Math.abs(actionData.offset.y)))
          ) {
            return;
          }
          preventDefaults(e);
        }
      },
      dragEndHandler(e): void {
        const rotated = chart.option('rotated');
        const options = zoomAndPan.options as ZoomAndPanOptions;
        const { actionData } = zoomAndPan;
        const isTouch = e.pointerType === 'touch';
        const getRange = ({
          translator, startCoord, curCoord,
        }: ZoomRangeArgs & { startCoord: number; curCoord: number }) => (): ThemeValue => [
          translator.from(startCoord),
          translator.from(curCoord),
        ];
        const getCoords = (
          curCoords: Coords,
          startCoords: Coords,
          field: CoordField,
        ): { curCoord: number; startCoord: number } => ({
          curCoord: curCoords[field],
          startCoord: startCoords[field],
        });
        const needToZoom = (
          axisOption: ZoomAndPanOptions['argumentAxis'],
          coords: { curCoord: number; startCoord: number },
        ): boolean => axisOption.zoom
          && Math.abs(coords.curCoord - coords.startCoord) > MIN_DRAG_DELTA;

        const panIsEmpty = actionData && actionData.action === 'pan' && !actionData.fallback && actionData.offset.x === 0 && actionData.offset.y === 0;

        if (!actionData || (isTouch && !zoomAndPan.panningVisualRangeEnabled()) || panIsEmpty) {
          return;
        }
        if (!isTouch) {
          preventDefaults(e);
        }
        if (actionData.action === 'zoom') {
          const zoomData = actionData as ZoomActionData;
          const curCoords = getPointerCoord(zoomData.curAxisRect, e);
          const argumentCoords = getCoords(curCoords, zoomData.startCoords, rotated ? 'y' : 'x');
          const valueCoords = getCoords(curCoords, zoomData.startCoords, rotated ? 'x' : 'y');
          const argumentAxesZoomed = needToZoom(options.argumentAxis, argumentCoords)
            && zoomAxes(
              e,
              chart._argumentAxes,
              getRange,
              true,
              argumentCoords,
              chart.getArgumentAxis(),
            );
          const valueAxesZoomed = needToZoom(options.valueAxis, valueCoords)
            && zoomAxes(e, actionData.valueAxes, getRange, true, valueCoords);

          if (valueAxesZoomed || argumentAxesZoomed) {
            chart._requestChange(['VISUAL_RANGE']);
          }

          zoomData.rect.dispose();
        } else if (actionData.action === 'pan') {
          finishAxesViewportChanging(zoomAndPan, 'pan', e, calcOffsetForDrag);
        }
        zoomAndPan.actionData = null;
      },
      pinchStartHandler(e): void {
        const actionData = prepareActionData(calcCenterForPinch(e), 'zoom');
        if (actionData.cancel) {
          cancelEvent(e);
          return;
        }
        zoomAndPan.actionData = actionData;
        startAxesViewportChanging(zoomAndPan, 'zoom', e);
      },
      pinchHandler(e): void {
        if (!zoomAndPan.actionData) {
          return;
        }
        axesViewportChanging(
          zoomAndPan,
          'zoom',
          e,
          (pinchEvent, actionData, coordField, scale) => calcCenterForPinch(pinchEvent)[coordField]
            - actionData.center[coordField]
            + (actionData.center[coordField] - actionData.center[coordField] * scale),
          calcCenterForPinch,
        );
        preventDefaults(e);
      },
      pinchEndHandler(e): void {
        if (!zoomAndPan.actionData) {
          return;
        }
        finishAxesViewportChanging(
          zoomAndPan,
          'zoom',
          e,
          (pinchEvent, actionData, coordField, scale) => {
            const startCenter = actionData.startCenter as Coords;
            return actionData.center[coordField]
              - startCenter[coordField]
              + (startCenter[coordField] - startCenter[coordField] * scale);
          },
        );
        zoomAndPan.actionData = null;
      },
      mouseWheelHandler(e): void {
        const options = zoomAndPan.options as ZoomAndPanOptions;
        const rotated = chart.option('rotated');
        const getRange = ({
          translator, coord, scale, axis,
        }: ZoomRangeArgs & { coord: number }) => (): ThemeValue => {
          const zoom = translator.zoom(-(coord - coord * scale), scale, axis.getZoomBounds());
          return { startValue: zoom.min, endValue: zoom.max };
        };
        const coords = calcCenterForDrag(e);
        let axesZoomed = false;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let targetAxes: XYAxis[] | undefined;
        if (options.valueAxis.zoom) {
          targetAxes = chart._valueAxes.filter((axis) => checkCoords(
            canvasToRect(axis.getCanvas()),
            coords,
          ));

          if (targetAxes.length === 0) {
            const targetCanvas = chart._valueAxes.reduce<Canvas | null>((r, axis) => {
              let canvas = r;
              if (!canvas && axis.coordsIn(coords.x, coords.y)) {
                canvas = axis.getCanvas();
              }
              return canvas;
            }, null);
            if (targetCanvas) {
              targetAxes = chart._valueAxes.filter((axis) => checkCoords(
                canvasToRect(axis.getCanvas()),
                {
                  x: targetCanvas.left,
                  y: targetCanvas.top,
                },
              ));
            }
          }
          axesZoomed = zoomAxes(
            e,
            targetAxes,
            getRange,
            Number(e.delta) > 0,
            {
              coord: rotated ? coords.x : coords.y,
            },
          );
        }
        if (options.argumentAxis.zoom) {
          const canZoom = chart._argumentAxes.some((axis) => {
            if (checkCoords(canvasToRect(axis.getCanvas()), coords)
                            || axis.coordsIn(coords.x, coords.y)) {
              return true;
            }
            return false;
          });
          const argumentAxesZoomed = canZoom
            && zoomAxes(
              e,
              chart._argumentAxes,
              getRange,
              Number(e.delta) > 0,
              { coord: rotated ? coords.y : coords.x },
              chart.getArgumentAxis(),
            );
          axesZoomed = axesZoomed || argumentAxesZoomed;
        }

        const isPanningAvailable = targetAxes
          ? isAxisAvailablePanning(targetAxes)
          : zoomAndPan.panningVisualRangeEnabled();

        if (axesZoomed) {
          chart._requestChange(['VISUAL_RANGE']);
          if (isPanningAvailable) {
            preventDefaults(e); // T249548
            setLastWheelTimer();
          }
        }

        if ((!axesZoomed || !isPanningAvailable) && lastWheelTimer) {
          preventDefaults(e, false);
          setLastWheelTimer();
        }
      },
      cleanup(): void {
        renderer.root.off(EVENTS_NS);
        zoomAndPan.actionData?.rect?.dispose();
        zoomAndPan.actionData = null;
        renderer.root.css({ 'touch-action': '' });
      },
      setup(options): void {
        zoomAndPan.cleanup();
        if (!options.argumentAxis.pan) {
          renderer.root.on(SCROLL_BAR_START_EVENT_NAME, cancelEvent);
        }
        if (options.argumentAxis.none && options.valueAxis.none) {
          return;
        }
        zoomAndPan.options = options;

        if ((options.argumentAxis.zoom || options.valueAxis.zoom) && options.allowMouseWheel) {
          renderer.root.on(wheelEvent + EVENTS_NS, zoomAndPan.mouseWheelHandler);
        }
        if ((options.argumentAxis.zoom || options.valueAxis.zoom) && options.allowTouchGestures) {
          renderer.root
            .on(PINCH_START_EVENT_NAME, { passive: false }, zoomAndPan.pinchStartHandler)
            .on(PINCH_EVENT_NAME, { passive: false }, zoomAndPan.pinchHandler)
            .on(PINCH_END_EVENT_NAME, zoomAndPan.pinchEndHandler);
        }

        renderer.root
          .on(
            DRAG_START_EVENT_NAME,
            { immediate: true, passive: false },
            zoomAndPan.dragStartHandler,
          )
          .on(DRAG_EVENT_NAME, { immediate: true, passive: false }, zoomAndPan.dragHandler)
          .on(DRAG_END_EVENT_NAME, zoomAndPan.dragEndHandler);

        renderer.root
          .on(SCROLL_BAR_START_EVENT_NAME, (e: ZoomEvent) => {
            zoomAndPan.actionData = {
              valueAxes: [],
              offset: { x: 0, y: 0 },
              center: { x: 0, y: 0 },
            };
            preventDefaults(e);
            startAxesViewportChanging(zoomAndPan, 'pan', e);
          })
          .on(SCROLL_BAR_MOVE_EVENT_NAME, (e: DragEvent) => {
            preventDefaults(e);
            if (e.scrollRange && options.argumentAxis.pan) {
              panArgumentAxisToThumb(e, e.scrollRange);
            } else {
              axesViewportChanging(zoomAndPan, 'pan', e, calcOffsetForDrag, (scrollEvent) => scrollEvent.offset);
            }
          })
          .on(SCROLL_BAR_END_EVENT_NAME, (e: DragEvent) => {
            preventDefaults(e);
            if (e.scrollRange && options.argumentAxis.pan && (e.offset.x || e.offset.y)) {
              panArgumentAxisToThumb(e, e.scrollRange);
            }
            finishAxesViewportChanging(zoomAndPan, 'pan', e, calcOffsetForDrag);
            zoomAndPan.actionData = null;
          });
      },

      panningVisualRangeEnabled(): boolean {
        return (
          isAxisAvailablePanning(chart._valueAxes) || isAxisAvailablePanning(chart._argumentAxes)
        );
      },
    };

    this._zoomAndPan = zoomAndPan;
  },
  members: {
    _setupZoomAndPan(this: ZoomAndPanHost): void {
      this._zoomAndPan.setup(this._themeManager.getOptions('zoomAndPan'));
    },
  },
  dispose(this: ZoomAndPanHost): void {
    this._zoomAndPan.cleanup();
  },
  customize(constructor: typeof BaseWidget): void {
    constructor.addChange({
      code: 'ZOOM_AND_PAN',
      handler(this: ZoomAndPanHost): void {
        this._setupZoomAndPan();
      },
      isThemeDependent: true,
      isOptionChange: true,
      option: 'zoomAndPan',
    });
  },
};
