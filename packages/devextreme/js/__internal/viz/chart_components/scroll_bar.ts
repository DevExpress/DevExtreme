import { noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import eventsEngine from '@ts/events/core/events_engine';
import { end as dragEventEnd, move as dragEventMove, start as dragEventStart } from '@ts/events/drag';
import { fireEvent } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Bounds, Canvas, Coords } from '@ts/viz/core/types';

import { Translator2D } from '../translators/translator2d';

const MIN_SCROLL_BAR_SIZE = 10;
const KEYBOARD_STEP_SHARE = 0.1;
const MAX_THUMB_PERCENT = 100;

type ScrollBarPosition = 'left' | 'right' | 'top' | 'bottom';

interface ScrollBarLayoutOptions {
  width: number;
  offset: number;
  vertical: boolean;
  position: ScrollBarPosition;
}

interface ScrollBarPointerEvent extends EngineEvent {
  offset: Coords;
}

interface ScrollBarRange {
  startValue: ThemeValue;
  endValue: ThemeValue;
}

interface ScrollBarDragEvent {
  type: string;
  originalEvent: ScrollBarPointerEvent;
  target: ThemeValue;
  offset: Coords;
  scrollRange: ScrollBarRange | undefined;
}

function getXCoord(
  canvas: Canvas,
  pos: ScrollBarPosition,
  offset: number,
  width: number,
): number {
  let x = 0;

  if (pos === 'right') {
    x = canvas.width - canvas.right + offset;
  } else if (pos === 'left') {
    x = canvas.left - offset - width;
  }

  return x;
}

function getYCoord(
  canvas: Canvas,
  pos: ScrollBarPosition,
  offset: number,
  width: number,
): number {
  let y = 0;

  if (pos === 'top') {
    y = canvas.top - offset;
  } else if (pos === 'bottom') {
    y = canvas.height - canvas.bottom + width + offset;
  }

  return y;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let ScrollBar = class ScrollBar {
  declare _translator: ThemeValue;

  declare _scroll: ThemeValue;

  declare _dragStartOffset?: number;

  declare _offset: number;

  declare _thumbLength: number;

  declare _scale: number;

  declare _layoutOptions: ScrollBarLayoutOptions;

  declare _translateWithOffset: number;

  declare _hasBreaks: boolean;

  declare _canvas: Canvas;

  declare pane: string;

  declare hideTitle: () => void;

  declare hideOuterElements: () => void;

  constructor(renderer: ThemeValue, group: ThemeValue) {
    this._translator = new Translator2D({}, {}, {});
    this._scroll = renderer.rect().append(group);
    this._addEvents();
  }

  _addEvents(): void {
    const scrollElement = this._scroll.element;

    eventsEngine.on(scrollElement, dragEventStart, (e) => {
      this._dragStartOffset = this._offset;

      fireEvent({
        type: 'dxc-scroll-start',
        originalEvent: e,
        target: scrollElement,
      });
    });

    eventsEngine.on(scrollElement, dragEventMove, (e: ScrollBarPointerEvent) => {
      const position = this._getDragPosition(e);
      this._applyPosition(position, position + this._thumbLength);

      fireEvent(this._getDragEvent('dxc-scroll-move', e, scrollElement, position));
    });

    eventsEngine.on(scrollElement, dragEventEnd, (e: ScrollBarPointerEvent) => {
      fireEvent(this._getDragEvent('dxc-scroll-end', e, scrollElement, this._getDragPosition(e)));
    });
  }

  _getDragPosition(e: ScrollBarPointerEvent): number {
    const offset = this._layoutOptions.vertical ? e.offset.y : e.offset.x;

    return (this._dragStartOffset ?? this._offset) + offset;
  }

  _getDragEvent(
    type: string,
    e: ScrollBarPointerEvent,
    target: ThemeValue,
    position: number,
  ): ScrollBarDragEvent {
    return {
      type,
      originalEvent: e,
      target,
      offset: {
        x: -e.offset.x * this._scale,
        y: -e.offset.y * this._scale,
      },
      scrollRange: this._getRangeAtPosition(position),
    };
  }

  _getBoundaryDirection(): number {
    return this._translateWithOffset || (this._hasBreaks ? 1 : 0);
  }

  _getRangeAtPosition(position: number): ScrollBarRange | undefined {
    const translator = this._translator;
    const length = this._thumbLength;

    if (!isFinite(position) || !isFinite(length)) {
      return undefined;
    }

    const visibleArea = translator.getCanvasVisibleArea();
    const lastPosition = Math.max(visibleArea.max - length, visibleArea.min);
    const start = Math.min(Math.max(position, visibleArea.min), lastPosition);

    const direction = this._getBoundaryDirection();
    const from = translator.from(start, -direction);
    const to = translator.from(start + length, direction);

    return translator.isInverted()
      ? { startValue: to, endValue: from }
      : { startValue: from, endValue: to };
  }

  update(options: ThemeValue): this {
    let { position } = options;
    const isVertical = options.rotated;
    const defaultPosition = isVertical ? 'right' : 'top';
    const secondaryPosition = isVertical ? 'left' : 'bottom';

    if (position !== defaultPosition && position !== secondaryPosition) {
      position = defaultPosition;
    }

    this._scroll.attr({
      rotate: !options.rotated ? -90 : 0,
      rotateX: 0,
      rotateY: 0,
      fill: options.color,
      width: options.width,
      opacity: options.opacity,
    });

    this._layoutOptions = {
      width: options.width,
      offset: options.offset,
      vertical: isVertical,
      position,
    };

    return this;
  }

  init(range: ThemeValue, stick: boolean, wholeRangeBreaks?: ThemeValue[]): this {
    const isDiscrete = range.axisType === 'discrete';
    this._translateWithOffset = (isDiscrete && !stick && 1) || 0;
    this._hasBreaks = !!wholeRangeBreaks?.length;
    this._translator.update(extend({}, range, {
      minVisible: null,
      maxVisible: null,
      visibleCategories: null,
      breaks: wholeRangeBreaks?.length ? wholeRangeBreaks : null,
      userBreaks: null,
    }, (isDiscrete && {
      min: null,
      max: null,
    }) || {}), this._canvas, { isHorizontal: !this._layoutOptions.vertical, stick, breaksSize: 0 });
    return this;
  }

  getOptions(): ScrollBarLayoutOptions {
    return this._layoutOptions;
  }

  setPane(panes: { name: string }[]): this {
    const { position } = this._layoutOptions;
    const pane = position === 'left' || position === 'top'
      ? panes[0]
      : panes[panes.length - 1];

    this.pane = pane.name;

    return this;
  }

  updateSize(canvas: Canvas): void {
    this._canvas = extend({}, canvas);

    const options = this._layoutOptions;
    const pos = options.position;
    const { offset, width } = options;

    this._scroll.attr({
      translateX: getXCoord(canvas, pos, offset, width),
      translateY: getYCoord(canvas, pos, offset, width),
    });
  }

  getMultipleAxesSpacing(): number {
    return 0;
  }

  estimateMargins(): Bounds { return this.getMargins(); }

  getMargins(): Bounds {
    const options = this._layoutOptions;
    const margins = {
      left: 0, top: 0, right: 0, bottom: 0,
    };

    margins[options.position] = options.width + options.offset;

    return margins;
  }

  shift(margins: Bounds): void {
    const options = this._layoutOptions;
    const side = options.position;
    const isVertical = options.vertical;
    const attr = {
      translateX: this._scroll.attr('translateX') ?? 0,
      translateY: this._scroll.attr('translateY') ?? 0,
    };
    const shift = margins[side];

    attr[isVertical ? 'translateX' : 'translateY'] += (side === 'left' || side === 'top' ? -1 : 1) * shift;
    this._scroll.attr(attr);
  }

  setPosition(min: ThemeValue, max: ThemeValue): void {
    const translator = this._translator;
    const direction = this._getBoundaryDirection();
    const minPoint = isDefined(min) ? translator.translate(min, -direction) : translator.translate('canvas_position_start');
    const maxPoint = isDefined(max) ? translator.translate(max, direction) : translator.translate('canvas_position_end');

    this._offset = Math.min(minPoint, maxPoint);
    this._thumbLength = Math.abs(maxPoint - minPoint);
    this._scale = this._thumbLength
      ? translator.canvasLength / this._thumbLength
      : translator.getScale(min, max);

    this._applyPosition(Math.min(minPoint, maxPoint), Math.max(minPoint, maxPoint));
  }

  customPositionIsAvailable(): boolean {
    return false;
  }

  getElement(): Element {
    return this._scroll.element as Element;
  }

  isVertical(): boolean {
    return this._layoutOptions.vertical;
  }

  getThumbPercent(): number {
    const { min, max } = this._translator.getCanvasVisibleArea();
    const track = max - min - this._thumbLength;
    if (!(track > 0)) {
      return 0;
    }
    const percent = Math.round(((this._offset - min) / track) * MAX_THUMB_PERCENT);
    return Math.min(Math.max(percent, 0), MAX_THUMB_PERCENT);
  }

  scrollByKey(keyName: string, keyboardEvent: KeyboardEvent): boolean {
    const position = this._getKeyPosition(keyName);
    if (position === undefined) {
      return false;
    }
    if (position !== this._offset) {
      this._scrollTo(position, keyboardEvent);
    }
    return true;
  }

  _getKeyPosition(keyName: string): number | undefined {
    const { min, max } = this._translator.getCanvasVisibleArea();
    const lastPosition = Math.max(max - this._thumbLength, min);
    const [backwardKey, forwardKey] = this._layoutOptions.vertical
      ? ['upArrow', 'downArrow']
      : ['leftArrow', 'rightArrow'];
    const positions: Record<string, number> = {
      [backwardKey]: this._offset - this._getKeyboardStep(),
      [forwardKey]: this._offset + this._getKeyboardStep(),
      pageUp: this._offset - this._thumbLength,
      pageDown: this._offset + this._thumbLength,
      home: min,
      end: lastPosition,
    };
    const position = positions[keyName];
    return position === undefined ? undefined : Math.min(Math.max(position, min), lastPosition);
  }

  _getKeyboardStep(): number {
    const interval = this._translator.getInterval() as number;
    return interval > 0 && interval <= this._thumbLength
      ? interval
      : this._thumbLength * KEYBOARD_STEP_SHARE;
  }

  _scrollTo(position: number, keyboardEvent: KeyboardEvent): void {
    const scrollElement = this._scroll.element;
    const startEvent = fireEvent({
      type: 'dxc-scroll-start',
      originalEvent: eventsEngine.Event(keyboardEvent),
      target: scrollElement,
    });
    if (startEvent.cancel) {
      return;
    }
    const shift = (position - this._offset) * this._scale;
    fireEvent({
      type: 'dxc-scroll-end',
      originalEvent: eventsEngine.Event(keyboardEvent),
      target: scrollElement,
      offset: { x: -shift, y: -shift },
      scrollRange: this._getRangeAtPosition(position),
    });
  }

  dispose(): void {
    this._scroll.dispose();
    this._scroll = null;
    this._translator = null;
  }

  _applyPosition(x1: number, x2: number): void {
    let start = x1;
    let end = x2;
    const visibleArea = this._translator.getCanvasVisibleArea();

    const { min, max } = visibleArea;

    if (max <= min) {
      return;
    }

    if (start > end) {
      [start, end] = [end, start];
    }

    start = Math.max(start, min);
    end = Math.min(end, max);

    if (end - start < MIN_SCROLL_BAR_SIZE) {
      if (max - min < MIN_SCROLL_BAR_SIZE) {
        start = min;
        end = max;
      } else {
        const center = (start + end) / 2;

        start = center - MIN_SCROLL_BAR_SIZE / 2;
        end = center + MIN_SCROLL_BAR_SIZE / 2;

        if (start < min) {
          start = min;
          end = min + MIN_SCROLL_BAR_SIZE;
        } else if (end > max) {
          end = max;
          start = max - MIN_SCROLL_BAR_SIZE;
        }
      }
    }

    start = Math.max(start, min);
    end = Math.min(end, max);

    const height = Math.max(end - start, 0);

    this._scroll.attr({
      y: start,
      height,
    });
  }
};

Object.assign(ScrollBar.prototype, {
  // Axis like functions
  hideTitle: noop,

  hideOuterElements: noop,
  // Axis like functions
});

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_ScrollBar(value: typeof ScrollBar): void {
  ScrollBar = value;
}
/// #ENDDEBUG
