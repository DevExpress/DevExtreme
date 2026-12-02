/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/no-unused-expressions */

import type { Coordinates } from '@js/core/renderer';
import { domAdapter } from '@ts/core/dom_adapter';
import { name as clickEventName } from '@ts/events/click';
import eventsEngine from '@ts/events/core/events_engine';
import pointer from '@ts/events/pointer';
import { eventData as _eventData } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';

const downPointerEventName = pointer.down;
const movePointerEventName = pointer.move;

interface TrackerNode {
  setHover: () => void;
  showTooltip: (coords: number[]) => void;
}

interface TrackerWidget {
  _renderer: { getRootOffset: () => Coordinates };
  _getOption: (name: string) => ThemeValue;
  clearHover: () => void;
  hideTooltip: () => void;
}

interface TrackerClickEvent {
  node: TrackerNode;
  coords: number[];
  event: ThemeValue;
}

export interface TrackerParameters {
  widget: TrackerWidget;
  root: ThemeValue;
  getData: (e: ThemeValue, tooltipData?: boolean) => ThemeValue;
  getNode: (id: number) => TrackerNode;
  click: (e: TrackerClickEvent) => void;
  getCoords?: (e: ThemeValue) => number[];
}

type ClickTrackerParameters = TrackerParameters & Required<Pick<TrackerParameters, 'getCoords'>>;

export class Tracker {
  declare _disposeHandlers: () => void;

  constructor(parameters: TrackerParameters) {
    this._initHandlers(parameters);
  }

  _initHandlers(parameters: TrackerParameters): void {
    const document = domAdapter.getDocument();

    const getCoords: ClickTrackerParameters['getCoords'] = function (e): number[] {
      // TODO: Looks like "eventData" just returns e.pageX, e.pageY. Investigate and use just
      // e.pageX, e.pageY is possible. Don't forget about touch.
      const data = _eventData(e);
      const offset = parameters.widget._renderer.getRootOffset();
      return [data.x - offset.left, data.y - offset.top];
    };
    const params = Object.assign(parameters, { getCoords });

    parameters.root.on(clickEventName, clickHandler);
    parameters.root.on(downPointerEventName, downHandler);
    eventsEngine.on(document, downPointerEventName, downHandler);
    eventsEngine.on(document, movePointerEventName, moveHandler);
    this._disposeHandlers = function (): void {
      parameters.root.off(clickEventName, clickHandler);
      parameters.root.off(downPointerEventName, downHandler);
      eventsEngine.off(document, downPointerEventName, downHandler);
      eventsEngine.off(document, movePointerEventName, moveHandler);
    };

    function clickHandler(e: ThemeValue): void {
      processClick(e, params);
    }

    // Previously "stopPropagation" was called from the "downHandler" - so event triggered on "root"
    // is not then triggered on "document".
    // Unfortunately it occurred (during T396917) that on touch devices calling "stopPropagation"
    // prevents the following "dxclick" event.
    // Generally I think it would be better to use only (dxpointerdown, dxpointermove, dxpointerup)
    // events (of course click is then implemented manually).
    // But for now removing "stopPropagation" will suffice - it can be implemented faster and with
    // less changes, there are no known drawbacks in it.
    // We use "stopPropagation" to prevent unexpected scrolling or zooming when widget has some own
    // scrolling behavior and is located inside another widget
    // (like dxScrollable) with its own scrolling behavior - dxTreeMap does not have own scrolling
    // behavior.
    let isRootDown = false;

    function downHandler(e: ThemeValue): void {
      if (isRootDown) {
        isRootDown = false;
      } else {
        if (parameters.getData(e) !== undefined) {
          isRootDown = true;
        }
        moveHandler(e);
      }
    }

    function moveHandler(e: ThemeValue): void {
      processHover(e, parameters);
      parameters.widget._getOption('tooltip').enabled && processTooltip(e, parameters);
    }
  }

  dispose(): void {
    this._disposeHandlers();
  }
}

function processClick(e: ThemeValue, params: ClickTrackerParameters): void {
  const id = params.getData(e);

  if (id >= 0) {
    params.click({
      node: params.getNode(id),
      coords: params.getCoords(e),
      event: e,
    });
  }
}

function processHover(e: ThemeValue, params: TrackerParameters): void {
  const id = params.getData(e);

  if (id >= 0) {
    params.getNode(id).setHover();
  } else {
    params.widget.clearHover();
  }
}

function processTooltip(e: ThemeValue, params: TrackerParameters): void {
  const id = params.getData(e, true);
  let coords;

  if (id >= 0) {
    coords = _eventData(e);
    params.getNode(id).showTooltip([coords.x, coords.y]);
  } else {
    params.widget.hideTooltip();
  }
}
