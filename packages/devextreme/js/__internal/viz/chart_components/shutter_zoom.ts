/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable func-names */

import type { Coordinates } from '@js/core/renderer';
import type { EmitterEvent } from '@ts/events/core/emitter';
import {
  end as dragEventEnd,
  move as dragEventMove,
  start as dragEventStart,
} from '@ts/events/drag';
import type Chart from '@ts/viz/chart';
import type {
  RendererInstance,
  SvgAttributes,
  SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';

interface ShutterCanvas {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  height: number;
}

interface Shutter {
  rect: SvgElementInstance;
  root: SvgElementInstance;
  rotated: boolean;
  rootOffset?: Coordinates;
  canvas?: ShutterCanvas;
  startCoord?: number;
  curCoord?: number;
  triggerStart: () => void;
  triggerEnd: (this: Shutter) => void;
  dispose: () => void;
  getRootOffset: () => Coordinates;
  getCanvas: () => ShutterCanvas;
}

type DraggingShutter = Shutter & Required<Pick<Shutter, 'rootOffset' | 'canvas' | 'startCoord'>>;

interface ShutterZoomOptions {
  chart: Chart;
  renderer: RendererInstance;
  rotated: boolean;
  shutterOptions: SvgAttributes;
}

type ShutterZoomHost = Chart & { _shutterZoom?: Shutter };

const SHUTTER_EVENTS_NS = '.shutter-zoom';
const DRAG_START_EVENT_NAME = dragEventStart + SHUTTER_EVENTS_NS;
const DRAG_UPDATE_EVENT_NAME = dragEventMove + SHUTTER_EVENTS_NS;
const DRAG_END_EVENT_NAME = dragEventEnd + SHUTTER_EVENTS_NS;

function getPointerCoord(
  rootOffset: Coordinates,
  canvas: ShutterCanvas,
  rotated: boolean,
  e: EmitterEvent,
): number {
  let coord = Math.floor(rotated ? e.pageY - rootOffset.top : e.pageX - rootOffset.left);
  const min = rotated ? canvas.y1 : canvas.x1;
  const max = rotated ? canvas.y2 : canvas.x2;

  if (coord < min) {
    coord = min;
  } else if (coord > max) {
    coord = max;
  }
  return coord;
}

function checkCoords(rootOffset: Coordinates, canvas: ShutterCanvas, e: EmitterEvent): boolean {
  const x = e.pageX - rootOffset.left;
  const y = e.pageY - rootOffset.top;
  return x >= canvas.x1 && x <= canvas.x2
        && y >= canvas.y1 && y <= canvas.y2;
}

function dragStartHandler(ctx: Shutter): (e: EmitterEvent) => void {
  return function (e): void {
    const offset = ctx.getRootOffset();
    const canvas = ctx.getCanvas();

    if (!checkCoords(offset, canvas, e)) {
      e.cancel = true;
      return;
    }

    ctx.rootOffset = offset;
    ctx.canvas = canvas;
    ctx.startCoord = getPointerCoord(offset, canvas, ctx.rotated, e);

    ctx.triggerStart();

    ctx.rect.attr({
      x: canvas.x1,
      y: canvas.y1,
      width: canvas.width,
      height: canvas.height,
    }).append(ctx.root);
  };
}

function dragHandler(ctx: DraggingShutter): (e: EmitterEvent) => void {
  return function (e): void {
    const curCoord = getPointerCoord(ctx.rootOffset, ctx.canvas, ctx.rotated, e);
    const attr: SvgAttributes = {};
    ctx.curCoord = curCoord;

    attr[ctx.rotated ? 'y' : 'x'] = Math.min(ctx.startCoord, curCoord);
    attr[ctx.rotated ? 'height' : 'width'] = Math.abs(ctx.startCoord - curCoord);
    ctx.rect.attr(attr);
  };
}

function dragEndHandler(ctx: Shutter): () => void {
  return function (): void {
    ctx.triggerEnd();
    ctx.rect.remove();
  };
}

function shutterZoom(options: ShutterZoomOptions): Shutter {
  const { chart } = options;
  const { renderer } = options;
  const { rotated } = options;
  const rect = renderer.rect(0, 0, 0, 0).attr(options.shutterOptions);
  const shutter: Shutter = {
    rect,
    root: renderer.root,
    rotated,
    triggerStart(): void { chart._eventTrigger('zoomStart'); },
    triggerEnd(this: Shutter): void {
      const tr = chart._argumentAxes[0].getTranslator();
      const rangeStart = Math.min(Number(this.startCoord), Number(this.curCoord));
      const rangeEnd = Math.max(Number(this.startCoord), Number(this.curCoord));
      chart._eventTrigger('zoomEnd', { rangeStart: tr.from(rangeStart), rangeEnd: tr.from(rangeEnd) });
    },
    dispose(): void {
      renderer.root.off(SHUTTER_EVENTS_NS);
      rect.dispose();
    },
    getRootOffset(): Coordinates {
      return renderer.getRootOffset();
    },
    getCanvas(): ShutterCanvas {
      const canvas = chart._canvas;
      const { panes } = chart;
      const firstPane = panes[0].canvas;
      const lastPane = panes[panes.length - 1].canvas;

      return {
        x1: firstPane.left,
        y1: firstPane.top,
        x2: canvas.width - lastPane.right,
        y2: canvas.height - lastPane.bottom,
        width: canvas.width - firstPane.left - lastPane.right,
        height: canvas.height - firstPane.top - lastPane.bottom,
      };
    },
  };

  renderer.root.off(SHUTTER_EVENTS_NS)
    .on(DRAG_START_EVENT_NAME, { direction: rotated ? 'vertical' : 'horizontal', immediate: true }, dragStartHandler(shutter))
    .on(DRAG_UPDATE_EVENT_NAME, dragHandler(shutter as DraggingShutter))
    .on(DRAG_END_EVENT_NAME, dragEndHandler(shutter));

  return shutter;
}

export default {
  name: 'shutter_zoom',

  init(this: ShutterZoomHost): void {
    const options = this.option('shutterZoom') || {};

    if (!options.enabled) {
      return;
    }

    this._shutterZoom = shutterZoom({
      chart: this,
      renderer: this._renderer,
      rotated: this.option('rotated'),
      shutterOptions: options,
    });
  },

  dispose(this: ShutterZoomHost): void {
    this._shutterZoom && this._shutterZoom.dispose();
  },
};
