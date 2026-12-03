/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */

import { version } from '@js/core/version';
import { resizeObserverSingleton } from '@ts/core/resize_observer';
import { each } from '@ts/core/utils/iterator';
import { resizeCallbacks as _windowResizeCallbacks } from '@ts/core/utils/resize_callbacks';
import { format as _stringFormat } from '@ts/core/utils/string';
import type { ActionConfig } from '@ts/core/widget/component';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import warnings from '@ts/viz/core/errors_warnings';
import { normalizeEnum } from '@ts/viz/core/utils';

const { ERROR_MESSAGES } = warnings;

interface EventInfo {
  name: string;
  newName?: string;
  actionSettings?: ActionConfig;
}

export type EventsMap = Record<string, EventInfo>;

type EventCallback = (arg: ThemeValue) => void;

export interface EventTrigger {
  (name: string, arg?: ThemeValue, complete?: () => void): void;
  change: (name: string) => boolean;
  applyChanges: () => void;
  dispose: () => void;
}

export type IncidentOccurred = (id: string, args?: ThemeValue[]) => void;

type ResizeSubscription = (handler: () => void) => void;

export function createEventTrigger(
  eventsMap: EventsMap,
  callbackGetter: (name: string, actionSettings?: ActionConfig) => EventCallback,
): EventTrigger {
  let events = eventsMap;
  let getCallback = callbackGetter;
  let triggers: Record<string, EventCallback> = {};

  each(events, (name, info) => {
    if (info.name) {
      createEvent(name);
    }
  });
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let changes: EventsMap | null | undefined;
  triggerEvent.change = function (name: string): boolean {
    const eventInfo = events[name];
    if (eventInfo) {
      (changes = changes || {})[name] = eventInfo;
    }
    return !!eventInfo;
  };
  triggerEvent.applyChanges = function (): void {
    if (changes) {
      each(changes, (name, eventInfo) => {
        createEvent(eventInfo.newName || name);
      });
      changes = null;
    }
  };
  triggerEvent.dispose = function (): void {
    // @ts-expect-error dispose() drops the references
    events = null;
    // @ts-expect-error dispose() drops the references
    getCallback = null;
    // @ts-expect-error dispose() drops the references
    triggers = null;
  };

  return triggerEvent;

  function createEvent(name: string): void {
    const eventInfo = events[name];

    triggers[eventInfo.name] = getCallback(name, eventInfo.actionSettings);
  }

  function triggerEvent(name: string, arg?: ThemeValue, complete?: () => void): void {
    triggers[name](arg);
    complete?.();
  }
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let createIncidentOccurred = function (
  widgetName: string,
  eventTrigger: EventTrigger,
): IncidentOccurred {
  return function incidentOccurred(id: string, args?: ThemeValue[]): void {
    const [template, ...values] = [ERROR_MESSAGES[id]].concat(args || []);
    eventTrigger('incidentOccurred', {
      target: {
        id,
        type: id.startsWith('E') ? 'error' : 'warning',
        args,
        text: _stringFormat(template, ...values),
        widget: widgetName,
        version,
      },
    });
  };
};

function getResizeManager(
  resizeCallback: () => void,
): (observe: ResizeSubscription, unsubscribe: ResizeSubscription) => () => void {
  return (observe, unsubscribe): () => void => {
    const { handler, dispose } = createDeferredHandler(resizeCallback, unsubscribe);

    observe(handler);
    return dispose;
  };
}

function createDeferredHandler(
  callback: () => void,
  unsubscribe: ResizeSubscription,
): { handler: () => void; dispose: () => void } {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const handler = function (): void {
    clearTimeout(timeout);
    // eslint-disable-next-line no-restricted-globals -- debounces resize events
    timeout = setTimeout(callback, 100);
  };

  return {
    handler,
    dispose(): void {
      clearTimeout(timeout);
      unsubscribe(handler);
    },
  };
}

export function createResizeHandler(
  contentElement: Element,
  redrawOnResize: boolean | string | undefined,
  resize: () => void,
): (() => void) | undefined {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let disposeHandler: (() => void) | undefined;
  const resizeManager = getResizeManager(resize);

  if (normalizeEnum(redrawOnResize) === 'windowonly') {
    disposeHandler = resizeManager(
      (handler) => _windowResizeCallbacks.add(handler),
      (handler) => _windowResizeCallbacks.remove(handler),
    );
  } else if (redrawOnResize === true) {
    disposeHandler = resizeManager(
      (handler) => resizeObserverSingleton.observe(contentElement, handler),
      () => resizeObserverSingleton.unobserve(contentElement),
    );
  }
  return disposeHandler;
}

/// #DEBUG
export { createEventTrigger as DEBUG_createEventTrigger };

const originalCreateIncidentOccurred = createIncidentOccurred;

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_stub_createIncidentOccurred(stub: typeof createIncidentOccurred): void {
  createIncidentOccurred = stub;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_restore_createIncidentOccurred(): void {
  createIncidentOccurred = originalCreateIncidentOccurred;
}

export { createResizeHandler as DEBUG_createResizeHandler };
/// #ENDDEBUG
