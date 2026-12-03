/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable max-classes-per-file -- the focus is a part of the tracker */

import { domAdapter } from '@ts/core/dom_adapter';
import { getNavigator, hasProperty } from '@ts/core/utils/window';
import eventsEngine from '@ts/events/core/events_engine';
import { name as wheelEventName } from '@ts/events/core/wheel';
import { addNamespace } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Coords } from '@ts/viz/core/types';
import { parseScalar } from '@ts/viz/core/utils';
import type { EventEmitterMethods } from '@ts/viz/vector_map/event_emitter';
import { makeEventEmitter } from '@ts/viz/vector_map/event_emitter';

const navigator = getNavigator();
const EVENT_NAMESPACE = 'dxVectorMap';
const EVENT_START = 'start';
const EVENT_MOVE = 'move';
const EVENT_END = 'end';
const EVENT_ZOOM = 'zoom';
const EVENT_HOVER_ON = 'hover-on';
const EVENT_HOVER_OFF = 'hover-off';
const EVENT_CLICK = 'click';
const EVENT_FOCUS_ON = 'focus-on';
const EVENT_FOCUS_MOVE = 'focus-move';
const EVENT_FOCUS_OFF = 'focus-off';

const CLICK_TIME_THRESHOLD = 500;
const CLICK_COORD_THRESHOLD_MOUSE = 5;
const CLICK_COORD_THRESHOLD_TOUCH = 20;
const DRAG_COORD_THRESHOLD_MOUSE = 5;
const DRAG_COORD_THRESHOLD_TOUCH = 10;
const WHEEL_COOLDOWN = 50;
const WHEEL_DIRECTION_COOLDOWN = 300;

interface EventNames {
  start: string;
  move: string;
  end: string;
  wheel: string;
}

type EventHandler = (event: ThemeValue) => void;

type FireCallback = (name: string, arg: ThemeValue) => void;

interface TrackerProjection {
  on: (handlers: { center: () => void; zoom: () => void }) => () => void;
}

interface TrackerParams {
  root: ThemeValue;
  projection: TrackerProjection;
  dataKey: string;
}

interface TrackerOptions {
  touchEnabled?: boolean;
  wheelEnabled?: boolean;
}

interface ClickState extends Coords {
  threshold: number;
  time: number;
}

interface DragState extends Coords {
  data: ThemeValue;
  active?: boolean;
}

// eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
let EVENTS: EventNames;

function getDistance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2));
}

function selectItem(flags: boolean[], items: string[]): string {
  let i = 0;
  const ii = flags.length;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let item;
  for (; i < ii; i += 1) {
    if (flags[i]) {
      item = items[i];
      break;
    }
  }
  return addNamespace(item || items[i], EVENT_NAMESPACE);
}

function setupEvents(mode?: string): void {
  // @ts-expect-error pointerEnabled and msPointerEnabled are legacy non-standard navigator flags
  let flags = [navigator.pointerEnabled, navigator.msPointerEnabled, hasProperty('ontouchstart')];
  /// #DEBUG
  if (arguments.length) {
    flags = [
      mode === 'pointer',
      mode === 'MSPointer',
      mode === 'touch',
    ];
  }
  /// #ENDDEBUG
  EVENTS = {
    start: selectItem(flags, ['pointerdown', 'MSPointerDown', 'touchstart mousedown', 'mousedown']),
    move: selectItem(flags, ['pointermove', 'MSPointerMove', 'touchmove mousemove', 'mousemove']),
    end: selectItem(flags, ['pointerup', 'MSPointerUp', 'touchend mouseup', 'mouseup']),
    wheel: addNamespace(wheelEventName, EVENT_NAMESPACE),
  };
}

setupEvents();

function isTouchEvent(event: ThemeValue): boolean {
  const { type, pointerType }: { type: string; pointerType: ThemeValue } = event.originalEvent;
  return type.startsWith('touch') || (type.startsWith('MSPointer') && pointerType !== 4) || (type.startsWith('pointer') && pointerType !== 'mouse');
}

function getEventCoords(event: ThemeValue): Coords {
  const { originalEvent } = event;
  const touch = (originalEvent.touches && originalEvent.touches[0]) || {};
  return {
    x: touch.pageX || originalEvent.pageX || event.pageX,
    y: touch.pageY || originalEvent.pageY || event.pageY,
  };
}

function getPointerId(event: { originalEvent: { pointerId?: number } }): number | undefined {
  return event.originalEvent.pointerId;
}

function getMultitouchEventCoords(event: ThemeValue, pointerId: number): Coords | null {
  let { originalEvent } = event;
  if (originalEvent.pointerId !== undefined) {
    originalEvent = originalEvent.pointerId === pointerId ? originalEvent : null;
  } else {
    originalEvent = originalEvent.touches[pointerId];
  }
  return originalEvent
    ? { x: originalEvent.pageX || event.pageX, y: originalEvent.pageY || event.pageY }
    : null;
}

function adjustWheelDelta(delta: number, lock: ThemeValue): number {
  if (delta === 0) { return 0; }

  let magnitude = Math.abs(delta);
  const sign = Math.round(delta / magnitude);

  if (lock.dir && sign !== lock.dir) { return 0; }

  lock.dir = sign;
  if (magnitude < 0.1) {
    magnitude = 0;
  } else if (magnitude < 1) {
    magnitude = 1;
  } else if (magnitude > 4) {
    magnitude = 4;
  } else {
    magnitude = Math.round(magnitude);
  }
  return sign * magnitude;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
let Focus = class Focus {
  declare dispose: () => void;

  declare turnOn: (data: ThemeValue, coords: Coords) => void;

  declare turnOff: () => void;

  declare cancel: () => void;

  constructor(fire: FireCallback) {
    let fireCallback = fire;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- dispose() clears it
    let that = this;
    let activeData: ThemeValue = null;
    let currentData: ThemeValue = null;
    let disabled = false;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let focusX;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let focusY;

    that.dispose = function (): void {
      // @ts-expect-error dispose releases the methods, the callback and the state
      that.turnOn = null;
      // @ts-expect-error dispose releases the methods, the callback and the state
      that.turnOff = null;
      // @ts-expect-error dispose releases the methods, the callback and the state
      that.cancel = null;
      // @ts-expect-error dispose releases the methods, the callback and the state
      that.dispose = null;
      // @ts-expect-error dispose releases the methods, the callback and the state
      that = null;
      // @ts-expect-error dispose releases the methods, the callback and the state
      fireCallback = null;
      activeData = null;
      currentData = null;
    };
    that.turnOn = function (data, coords): void {
      if (data === currentData && disabled) { return; }
      disabled = false;
      currentData = data;

      function onCheck(result: boolean): void {
        disabled = !result;
        if (result) {
          activeData = currentData;
        }
      }
      if (activeData) {
        focusX = coords.x;
        focusY = coords.y;
        if (currentData === activeData) {
          fireCallback(EVENT_FOCUS_MOVE, { data: currentData, x: focusX, y: focusY });
          onCheck(true);
        } else {
          fireCallback(EVENT_FOCUS_ON, {
            data: currentData, x: focusX, y: focusY, done: onCheck,
          });
        }
      } else {
        focusX = coords.x;
        focusY = coords.y;
        fireCallback(EVENT_FOCUS_ON, {
          data: currentData, x: focusX, y: focusY, done: onCheck,
        });
      }
    };
    that.turnOff = function (): void {
      currentData = null;
      if (activeData && !disabled) {
        fireCallback(EVENT_FOCUS_OFF, { data: activeData });
        activeData = null;
      }
    };
    that.cancel = function (): void {
      if (activeData) {
        fireCallback(EVENT_FOCUS_OFF, { data: activeData });
      }
      activeData = null;
      currentData = null;
    };
  }
};

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Tracker = class Tracker {
  declare _root: ThemeValue;

  declare _focus: InstanceType<typeof Focus>;

  declare _docHandlers: Record<string, EventHandler>;

  declare _rootHandlers: Record<string, EventHandler>;

  declare _wheelLock: ThemeValue;

  declare _clickState: ClickState | null;

  declare _dragState: DragState | null;

  declare _zoomState: ThemeValue;

  declare _hoverState: { data: ThemeValue } | null;

  declare _hoverTarget: ThemeValue;

  declare _isTouchEnabled: boolean;

  declare _isWheelEnabled: boolean;

  declare _eventNames: string[];

  declare _initEvents: OmitThisParameter<EventEmitterMethods['_initEvents']>;

  declare _disposeEvents: OmitThisParameter<EventEmitterMethods['_disposeEvents']>;

  declare _fire: OmitThisParameter<EventEmitterMethods['_fire']>;

  declare on: OmitThisParameter<EventEmitterMethods['on']>;

  constructor(parameters: TrackerParams) {
    this._root = parameters.root;
    this._createEventHandlers(parameters.dataKey);
    this._createProjectionHandlers(parameters.projection);
    this._initEvents();
    this._focus = new Focus((name, arg) => {
      this._fire(name, arg);
    });
    this._attachHandlers();
  }

  dispose(): void {
    this._detachHandlers();
    this._disposeEvents();
    this._focus.dispose();
    this._root = null;
    // @ts-expect-error dispose releases the root, the focus and the handlers
    this._focus = null;
    // @ts-expect-error dispose releases the root, the focus and the handlers
    this._docHandlers = null;
    // @ts-expect-error dispose releases the root, the focus and the handlers
    this._rootHandlers = null;
  }

  _startClick(event: ThemeValue, data: ThemeValue): void {
    if (!data) { return; }
    const coords = getEventCoords(event);
    this._clickState = {
      x: coords.x,
      y: coords.y,
      threshold: isTouchEvent(event) ? CLICK_COORD_THRESHOLD_TOUCH : CLICK_COORD_THRESHOLD_MOUSE,
      time: Date.now(),
    };
  }

  _endClick(event: ThemeValue, data: ThemeValue): void {
    const state = this._clickState;

    if (!state) { return; }

    if (data && Date.now() - state.time <= CLICK_TIME_THRESHOLD) {
      const { threshold } = state;
      const coords = getEventCoords(event);
      if (Math.abs(coords.x - state.x) <= threshold && Math.abs(coords.y - state.y) <= threshold) {
        this._fire(EVENT_CLICK, {
          data, x: coords.x, y: coords.y, $event: event,
        });
      }
    }
    this._clickState = null;
  }

  _startDrag(event: ThemeValue, data: ThemeValue): void {
    if (!data) { return; }
    const coords = getEventCoords(event);
    const state = { x: coords.x, y: coords.y, data };
    this._dragState = state;
    this._fire(EVENT_START, { x: state.x, y: state.y, data: state.data });
  }

  _moveDrag(event: ThemeValue, data: ThemeValue): void {
    const state = this._dragState;

    if (!state) { return; }

    const coords = getEventCoords(event);
    const threshold = isTouchEvent(event) ? DRAG_COORD_THRESHOLD_TOUCH : DRAG_COORD_THRESHOLD_MOUSE;
    if (
      state.active
      || Math.abs(coords.x - state.x) > threshold
      || Math.abs(coords.y - state.y) > threshold
    ) {
      state.x = coords.x;
      state.y = coords.y;
      state.active = true;
      state.data = data || {};
      this._fire(EVENT_MOVE, { x: state.x, y: state.y, data: state.data });
    }
  }

  _endDrag(): void {
    const state = this._dragState;
    if (!state) { return; }
    this._dragState = null;
    this._fire(EVENT_END, { x: state.x, y: state.y, data: state.data });
  }

  _wheelZoom(event: ThemeValue, data: ThemeValue): void {
    if (!data) { return; }
    const lock = this._wheelLock;
    const time = Date.now();

    if (time - lock.time <= WHEEL_COOLDOWN) { return; }
    // T136650
    if (time - lock.dirTime > WHEEL_DIRECTION_COOLDOWN) {
      lock.dir = 0;
    }
    // T107589, T136650
    const delta = adjustWheelDelta(event.delta / 120 || 0, lock);

    if (delta === 0) { return; }

    const coords = getEventCoords(event);
    this._fire(EVENT_ZOOM, { delta, x: coords.x, y: coords.y });
    lock.time = time;
    lock.dirTime = time;
  }

  _startZoom(event: ThemeValue, data: ThemeValue): void {
    if (!isTouchEvent(event) || !data) {
      return;
    }

    const state = this._zoomState || {};
    this._zoomState = state;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let coords;

    if (state.pointer1 && state.pointer2) { return; }

    if (state.pointer1 === undefined) {
      state.pointer1 = getPointerId(event) || 0;
      coords = getMultitouchEventCoords(event, state.pointer1);
      state.x1_0 = coords.x;
      state.x1 = state.x1_0;
      state.y1_0 = coords.y;
      state.y1 = state.y1_0;
    }
    if (state.pointer2 === undefined) {
      const pointer2 = getPointerId(event) || 1;
      if (pointer2 !== state.pointer1) {
        coords = getMultitouchEventCoords(event, pointer2);
        if (coords) {
          state.x2_0 = coords.x;
          state.x2 = state.x2_0;
          state.y2_0 = coords.y;
          state.y2 = state.y2_0;
          state.pointer2 = pointer2;
          state.ready = true;
          this._endDrag();
        }
      }
    }
  }

  _moveZoom(event: ThemeValue): void {
    const state = this._zoomState;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let coords;

    if (!state || !isTouchEvent(event)) {
      return;
    }

    if (state.pointer1 !== undefined) {
      coords = getMultitouchEventCoords(event, state.pointer1);
      if (coords) {
        state.x1 = coords.x;
        state.y1 = coords.y;
      }
    }
    if (state.pointer2 !== undefined) {
      coords = getMultitouchEventCoords(event, state.pointer2);
      if (coords) {
        state.x2 = coords.x;
        state.y2 = coords.y;
      }
    }
  }

  _endZoom(event: ThemeValue): void {
    const state = this._zoomState;

    if (!state || !isTouchEvent(event)) {
      return;
    }

    if (state.ready) {
      const startDistance = getDistance(state.x1_0, state.y1_0, state.x2_0, state.y2_0);
      const currentDistance = getDistance(state.x1, state.y1, state.x2, state.y2);
      this._fire(EVENT_ZOOM, {
        ratio: currentDistance / startDistance,
        x: (state.x1_0 + state.x2_0) / 2,
        y: (state.y1_0 + state.y2_0) / 2,
      });
    }
    this._zoomState = null;
  }

  _startHover(event: ThemeValue, data: ThemeValue): void {
    this._doHover(event, data, true);
  }

  _moveHover(event: ThemeValue, data: ThemeValue): void {
    this._doHover(event, data, false);
  }

  _doHover(event: ThemeValue, data: ThemeValue, isTouch: boolean): void {
    if ((this._dragState && this._dragState.active) || (this._zoomState && this._zoomState.ready)) {
      this._cancelHover();
      return;
    }

    if (
      isTouchEvent(event) !== isTouch
      || this._hoverTarget === event.target
      || (this._hoverState && this._hoverState.data === data)
    ) {
      return;
    }

    this._cancelHover();
    if (data) {
      this._hoverState = { data };
      this._fire(EVENT_HOVER_ON, { data });
    }
    this._hoverTarget = event.target;
  }

  _cancelHover(): void {
    const state = this._hoverState;
    this._hoverState = null;
    this._hoverTarget = null;
    if (state) {
      this._fire(EVENT_HOVER_OFF, { data: state.data });
    }
  }

  _startFocus(event: ThemeValue, data: ThemeValue): void {
    this._doFocus(event, data, true);
  }

  _moveFocus(event: ThemeValue, data: ThemeValue): void {
    this._doFocus(event, data, false);
  }

  _doFocus(event: ThemeValue, data: ThemeValue, isTouch: boolean): void {
    if ((this._dragState && this._dragState.active) || (this._zoomState && this._zoomState.ready)) {
      this._cancelFocus();
      return;
    }

    if (isTouchEvent(event) !== isTouch) { return; }

    this._focus.turnOff();
    if (data) {
      this._focus.turnOn(data, getEventCoords(event));
    }
  }

  _cancelFocus(): void {
    this._focus.cancel();
  }

  _createEventHandlers(DATA_KEY: string): void {
    this._docHandlers = {};
    this._rootHandlers = {};

    // Actually it is responsibility of the text element wrapper to handle "data" to its span
    // elements (if there are any).
    // Now to avoid not so necessary complication of renderer text-span issue is handled on the side
    // of the tracker.
    function getData(event: ThemeValue): ThemeValue {
      const { target } = event;
      return (target.tagName === 'tspan' ? target.parentNode : target)[DATA_KEY];
    }

    this._docHandlers[EVENTS.start] = (event): void => {
      const isTouch = isTouchEvent(event);
      const data = getData(event);

      if (isTouch && !this._isTouchEnabled) {
        return;
      }
      if (data) {
        event.preventDefault();
      }

      this._startClick(event, data);
      this._startDrag(event, data);
      this._startZoom(event, data);
      this._startHover(event, data);
      this._startFocus(event, data);
    };

    this._docHandlers[EVENTS.move] = (event): void => {
      const isTouch = isTouchEvent(event);
      const data = getData(event);

      if (isTouch && !this._isTouchEnabled) {
        return;
      }

      this._moveDrag(event, data);
      this._moveZoom(event);
      this._moveHover(event, data);
      this._moveFocus(event, data);
    };

    this._docHandlers[EVENTS.end] = (event): void => {
      const isTouch = isTouchEvent(event);
      const data = getData(event);

      if (isTouch && !this._isTouchEnabled) {
        return;
      }

      this._endClick(event, data);
      this._endDrag();
      this._endZoom(event);
    };

    this._rootHandlers[EVENTS.wheel] = (event): void => {
      this._cancelFocus();

      if (!this._isWheelEnabled) {
        return;
      }

      const data = getData(event);
      if (data) {
        event.preventDefault();
        event.stopPropagation(); // T249548
        this._wheelZoom(event, data);
      }
    };
    this._wheelLock = { dir: 0 };
  }

  _createProjectionHandlers(projection: TrackerProjection): void {
    const handler = (): void => {
      // `_cancelHover` probably should also be called here but for now let it not be so
      this._cancelFocus();
    };
    projection.on({ center: handler, zoom: handler }); // T247841
  }

  reset(): void {
    this._clickState = null;
    this._endDrag();
    this._cancelHover();
    this._cancelFocus();
  }

  setOptions(options: TrackerOptions): void {
    this.reset();
    this._detachHandlers();
    this._isTouchEnabled = !!parseScalar(options.touchEnabled, true);
    this._isWheelEnabled = !!parseScalar(options.wheelEnabled, true);
    this._attachHandlers();
  }

  _detachHandlers(): void {
    if (this._isTouchEnabled) {
      this._root.css({ 'touch-action': '', '-webkit-user-select': '' })
        .off(addNamespace('MSHoldVisual', EVENT_NAMESPACE))
        .off(addNamespace('contextmenu', EVENT_NAMESPACE));
    }
    eventsEngine.off(domAdapter.getDocument(), this._docHandlers);
    this._root.off(this._rootHandlers);
  }

  _attachHandlers(): void {
    if (this._isTouchEnabled) {
      this._root.css({ 'touch-action': 'none', '-webkit-user-select': 'none' })
        .on(addNamespace('MSHoldVisual', EVENT_NAMESPACE), (event) => {
          event.preventDefault();
        })
        .on(addNamespace('contextmenu', EVENT_NAMESPACE), (event) => {
          if (isTouchEvent(event)) {
            event.preventDefault();
          }
        });
    }
    eventsEngine.on(domAdapter.getDocument(), this._docHandlers);
    this._root.on(this._rootHandlers);
  }
};

Object.assign(Tracker.prototype, {
  _eventNames: [
    EVENT_START, EVENT_MOVE, EVENT_END, EVENT_ZOOM, EVENT_CLICK,
    EVENT_HOVER_ON, EVENT_HOVER_OFF,
    EVENT_FOCUS_ON, EVENT_FOCUS_OFF, EVENT_FOCUS_MOVE,
  ],
});

makeEventEmitter(Tracker);

/// #DEBUG
const originFocus = Focus;

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _DEBUG_forceEventMode(mode: string): void {
  setupEvents(mode);
}

export { Focus };

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _DEBUG_stubFocusType(focusType: typeof Focus): void {
  Focus = focusType;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _DEBUG_restoreFocusType(): void {
  Focus = originFocus;
}
/// #ENDDEBUG

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_Tracker(value: typeof Tracker): void {
  Tracker = value;
}
/// #ENDDEBUG
