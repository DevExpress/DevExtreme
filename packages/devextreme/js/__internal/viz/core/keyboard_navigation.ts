import { domAdapter } from '@ts/core/dom_adapter';
import messageLocalization from '@ts/core/localization/message';
import { renderer as $ } from '@ts/core/renderer';
import { HIDDEN_FOR_EXPORT } from '@ts/core/utils/svg';
import { isDefined } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import eventsEngine from '@ts/events/core/events_engine';
import { addNamespace } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { FocusRingArc, FocusRingColors } from '@ts/viz/core/focus_ring';
import type { RendererInstance, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { getTheme } from '@ts/viz/themes';

const EVENT_NAMESPACE = 'dxVizKeyboardNavigation';
const KEYDOWN_EVENT = addNamespace('keydown', EVENT_NAMESPACE);
const FOCUSIN_EVENT = addNamespace('focusin', EVENT_NAMESPACE);
const FOCUSOUT_EVENT = addNamespace('focusout', EVENT_NAMESPACE);

const LIVE_REGION_CLASS_SUFFIX = 'live-region';
const FOCUS_RING_CLASS_SUFFIX = 'focus-ring';
const REPEATED_ANNOUNCEMENT_SUFFIX = ' ';

export const SERIES_TYPE_MESSAGE_KEYS: Record<string, string> = {
  area: 'vizChart-seriesTypeArea',
  stackedarea: 'vizChart-seriesTypeArea',
  fullstackedarea: 'vizChart-seriesTypeArea',
  splinearea: 'vizChart-seriesTypeArea',
  stackedsplinearea: 'vizChart-seriesTypeArea',
  fullstackedsplinearea: 'vizChart-seriesTypeArea',
  steparea: 'vizChart-seriesTypeArea',
  bar: 'vizChart-seriesTypeBar',
  stackedbar: 'vizChart-seriesTypeBar',
  fullstackedbar: 'vizChart-seriesTypeBar',
  bubble: 'vizChart-seriesTypeBubble',
  candlestick: 'vizChart-seriesTypeCandlestick',
  doughnut: 'vizChart-seriesTypeDoughnut',
  donut: 'vizChart-seriesTypeDoughnut',
  line: 'vizChart-seriesTypeLine',
  stackedline: 'vizChart-seriesTypeLine',
  fullstackedline: 'vizChart-seriesTypeLine',
  spline: 'vizChart-seriesTypeLine',
  stackedspline: 'vizChart-seriesTypeLine',
  fullstackedspline: 'vizChart-seriesTypeLine',
  stepline: 'vizChart-seriesTypeLine',
  pie: 'vizChart-seriesTypePie',
  rangearea: 'vizChart-seriesTypeRangeArea',
  rangebar: 'vizChart-seriesTypeRangeBar',
  scatter: 'vizChart-seriesTypeScatter',
  stock: 'vizChart-seriesTypeStock',
};

const LABEL_ATTRIBUTE = 'aria-label';

const VISUALLY_HIDDEN_STYLE = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: '0',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: '0',
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OutlinedGraphic {
  element: Element;
  attr: (name: string) => unknown;
}

export interface PointAnchor {
  x: number;
  y: number;
}

export interface PointGraphic extends OutlinedGraphic {
  type?: string;
}

export interface FocusablePoint {
  graphic?: PointGraphic | null;
  getMarkerVisibility: () => boolean | undefined;
  getTooltipParams: () => PointAnchor;
  getColor: () => string;
}

export interface LegendItemView {
  group: { element: Element };
  label: { attr: (name: 'text') => string | undefined };
  tracker: { id?: number; argument?: unknown; argumentIndex?: number };
}

export interface InteractiveLegend {
  isItemVisible: (item: LegendItemView) => boolean;
  describeItem?: (item: LegendItemView) => string | undefined;
  activateItem: (item: LegendItemView, event: EngineEvent) => void;
  hoverItem: (item: LegendItemView, rect: Rect) => void;
  clearHover: () => void;
}

export function isDefinedText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

export function toKeyboardEvent(event: EngineEvent): KeyboardEvent {
  return (event.originalEvent ?? event) as unknown as KeyboardEvent;
}

export function getTitleText(title: unknown): string {
  if (typeof title === 'string') {
    return title;
  }
  return (title as { text?: string } | undefined)?.text ?? '';
}

export function joinSentences(parts: (string | undefined)[]): string {
  return parts.filter(isDefinedText).join('. ');
}

export function joinPhrases(parts: (string | undefined)[]): string {
  return parts.filter(isDefinedText).join(', ');
}

const NEXT_ITEM_KEYS = ['rightArrow', 'downArrow'];
const PREVIOUS_ITEM_KEYS = ['leftArrow', 'upArrow'];
const LIST_NAVIGATION_KEYS = [...NEXT_ITEM_KEYS, ...PREVIOUS_ITEM_KEYS, 'home', 'end'];

export function isListNavigationKey(keyName: string): boolean {
  return LIST_NAVIGATION_KEYS.includes(keyName);
}

export function getListNeighbor<T>(items: T[], current: T, keyName: string): T | undefined {
  const index = Math.max(items.indexOf(current), 0);
  if (keyName === 'home') {
    return items[0];
  }
  if (keyName === 'end') {
    return items[items.length - 1];
  }
  if (NEXT_ITEM_KEYS.includes(keyName)) {
    return items[Math.min(index + 1, items.length - 1)];
  }
  if (PREVIOUS_ITEM_KEYS.includes(keyName)) {
    return items[Math.max(index - 1, 0)];
  }
  return undefined;
}

export function describePosition<T>(items: T[], item: T): string {
  return messageLocalization.format('vizChart-pointPosition', items.indexOf(item) + 1, items.length);
}

export function getStrokeHalfWidth(graphic: OutlinedGraphic): number {
  const stroke = graphic.attr('stroke');
  if (!isDefined(stroke) || stroke === 'none') {
    return 0;
  }
  return (Number(graphic.attr('stroke-width')) || 0) / 2;
}

export function getArcOutline(graphic: OutlinedGraphic): FocusRingArc {
  const strokeHalfWidth = getStrokeHalfWidth(graphic);
  const innerRadius = Number(graphic.attr('innerRadius'));
  return {
    x: Number(graphic.attr('x')),
    y: Number(graphic.attr('y')),
    innerRadius: innerRadius > 0 ? innerRadius - strokeHalfWidth : 0,
    outerRadius: Number(graphic.attr('outerRadius')) + strokeHalfWidth,
    startAngle: Number(graphic.attr('startAngle')),
    endAngle: Number(graphic.attr('endAngle')),
  };
}

export function removeAttributes(element: Element, names: string[]): void {
  names.forEach((name) => element.removeAttribute(name));
}

export abstract class VizKeyboardNavigation {
  protected readonly widget: ThemeValue;

  protected readonly element: HTMLElement;

  protected isAttached = false;

  private rootAttributeNames: string[] = [];

  private liveRegion: HTMLElement | null = null;

  private focusRing: SvgElementInstance | null = null;

  private lastAnnouncement = '';

  constructor(widget: ThemeValue) {
    this.widget = widget;
    this.element = widget._$element.get(0);
  }

  refresh(): void {
    if (!this.isEnabled()) {
      if (this.isAttached) {
        this.detach();
        this.reset();
      }
      return;
    }
    this.attach();
    this.updateLabel();
    this.update();
  }

  dispose(): void {
    this.detach();
  }

  handleAnimationEnd(): void {
    if (this.isAttached) {
      this.redrawFocusRing();
    }
  }

  protected abstract redrawFocusRing(): void;

  protected abstract getRootAttributes(): Record<string, string | number>;

  protected abstract getDefaultLabel(): string;

  protected abstract describeWidget(): string;

  protected abstract update(): void;

  protected abstract reset(): void;

  protected abstract handleKeyDown(event: EngineEvent): void;

  protected handleFocusIn(event: EngineEvent): void {
    if (event.target === this.element) {
      this.updateLabel();
    }
  }

  protected handleFocusOut(event: EngineEvent): void {
    const next = (event.relatedTarget ?? null) as Node | null;
    if (!next || !this.element.contains(next)) {
      this.announce('');
    }
  }

  protected isRedrawing(): boolean {
    return Boolean(this.widget._applyingChanges);
  }

  protected isEnabled(): boolean {
    return this.widget.option('keyboardNavigation.enabled') !== false
      && !this.widget.option('disabled');
  }

  private attach(): void {
    if (this.isAttached) {
      return;
    }
    this.isAttached = true;
    this.liveRegion = this.createLiveRegion();

    const attributes = this.getRootAttributes();
    this.rootAttributeNames = Object.keys(attributes);
    $(this.element).attr(attributes);

    eventsEngine.on(this.element, KEYDOWN_EVENT, (event: EngineEvent) => this.handleKeyDown(event));
    eventsEngine.on(this.element, FOCUSIN_EVENT, (event: EngineEvent) => this.handleFocusIn(event));
    eventsEngine.on(
      this.element,
      FOCUSOUT_EVENT,
      (event: EngineEvent) => this.handleFocusOut(event),
    );
  }

  private detach(): void {
    if (!this.isAttached) {
      return;
    }
    this.isAttached = false;
    eventsEngine.off(this.element, `.${EVENT_NAMESPACE}`);
    this.removeFocusRing();
    this.liveRegion?.remove();
    this.liveRegion = null;
    removeAttributes(this.element, [...this.rootAttributeNames, LABEL_ATTRIBUTE]);
    this.rootAttributeNames = [];
    this.lastAnnouncement = '';
  }

  private createLiveRegion(): HTMLElement {
    const liveRegion = $('<div>')
      .addClass(this.getClassName(LIVE_REGION_CLASS_SUFFIX))
      .attr({ 'aria-live': 'polite', 'aria-atomic': 'true' })
      .css(VISUALLY_HIDDEN_STYLE)
      .appendTo(this.element);
    return liveRegion.get(0);
  }

  private getClassName(suffix: string): string {
    return `${this.widget._rootClassPrefix}-${suffix}`;
  }

  protected announce(text: string): void {
    if (!this.liveRegion) {
      return;
    }
    const message = text === this.lastAnnouncement ? `${text}${REPEATED_ANNOUNCEMENT_SUFFIX}` : text;
    this.lastAnnouncement = message;
    this.liveRegion.textContent = message;
  }

  protected updateLabel(): void {
    const isFocused = this.getActiveElement() === this.element;
    $(this.element).attr({ [LABEL_ATTRIBUTE]: this.getLabel(isFocused) });
  }

  protected getActiveElement(): Element | null {
    return domAdapter.getActiveElement(this.element);
  }

  protected getLabel(isFocused: boolean): string {
    return joinSentences([
      isFocused ? this.describeWidget() : this.getShortName(),
      this.widget.option('accessibility.description'),
    ]);
  }

  protected getShortName(): string {
    return this.getTitle();
  }

  protected getTitle(): string {
    const title = getTitleText(this.widget.option('title'));
    return isDefinedText(title) ? title : this.getDefaultLabel();
  }

  protected formatValue(value: unknown): string {
    return String(this.widget._tooltip.formatValue(value));
  }

  protected getRootRelativeRect(element: Element): Rect {
    const root = this.widget._renderer.root.element.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - root.left,
      y: rect.top - root.top,
      width: rect.width,
      height: rect.height,
    };
  }

  protected getGraphicBox(graphic: OutlinedGraphic): Rect {
    const rect = this.getRootRelativeRect(graphic.element);
    const strokeHalfWidth = getStrokeHalfWidth(graphic);
    return {
      x: rect.x - strokeHalfWidth,
      y: rect.y - strokeHalfWidth,
      width: rect.width + strokeHalfWidth * 2,
      height: rect.height + strokeHalfWidth * 2,
    };
  }

  protected getRenderer(): RendererInstance {
    return this.widget._renderer as RendererInstance;
  }

  protected createFocusRingGroup(parent?: SvgElementInstance): SvgElementInstance {
    this.removeFocusRing();
    const renderer = this.getRenderer();
    const group = renderer.g()
      .attr({
        class: this.getClassName(FOCUS_RING_CLASS_SUFFIX),
        'pointer-events': 'none',
        [HIDDEN_FOR_EXPORT]: true,
      })
      .append(parent ?? renderer.root);
    this.focusRing = group;
    return group;
  }

  protected getFocusRingColors(): FocusRingColors {
    const themeManager = this.widget._themeManager;
    return {
      ring: themeManager.theme('title')?.font.color ?? getTheme(themeManager.themeName()).primaryTitleColor,
      halo: this.widget.option('containerBackgroundColor') || themeManager.theme().containerBackgroundColor,
    };
  }

  protected removeFocusRing(): void {
    this.focusRing?.remove();
    this.focusRing?.dispose();
    this.focusRing = null;
  }
}
