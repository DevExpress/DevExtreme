import messageLocalization from '@ts/core/localization/message';
import { renderer as $ } from '@ts/core/renderer';
import { adjust } from '@ts/core/utils/math';
import { isDefined, isFunction } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { isCommandKeyPressed, normalizeKeyName } from '@ts/events/utils/index';
import { isFocusLost } from '@ts/scheduler/utils/is_focus_lost';
import axesConstants from '@ts/viz/axes/axes_constants';
import type { AxisBreak } from '@ts/viz/axes/xy_axes';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { drawRectFocusRing, fitFocusRingBox } from '@ts/viz/core/focus_ring';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import type {
  InteractiveLegend, LegendItemView, PointAnchor, PointGraphic,
} from '@ts/viz/core/keyboard_navigation';
import {
  getTitleText,
  isDefinedText,
  joinPhrases,
  joinSentences,
  removeAttributes,
  SERIES_TYPE_MESSAGE_KEYS,
  toKeyboardEvent,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { getPower } from '@ts/viz/core/utils';

const PIE_TRACKER_TYPE = 'PieTracker';
const POLAR_WIDGET_TYPE = 'polar';
const ANTICLOCKWISE_DIRECTION = 'anticlockwise';
const STACKED_TYPE_PREFIX = 'stacked';
const FULL_STACKED_TYPE_PREFIX = 'fullstacked';
const SCROLL_BAR_VALUE_MAX = 100;
const RANGE_BOUND_STEP_SHARE = 0.1;
const DISCRETE_AXIS_TYPE = 'discrete';
const MAX_LISTED_EMPTY_ARGUMENTS = 3;
const SERIES_FACTS_KINDS: Record<string, SeriesFactsKind> = {
  'vizChart-seriesTypeLine': 'trend',
  'vizChart-seriesTypeArea': 'trend',
  'vizChart-seriesTypeBar': 'bars',
  'vizChart-seriesTypeBubble': 'bubbles',
};
const SCROLL_BAR_ATTRIBUTES = [
  'tabindex',
  'role',
  'aria-orientation',
  'aria-label',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuenow',
  'aria-valuetext',
];

type PlotDirection = 'previousPoint' | 'nextPoint' | 'previousSeries' | 'nextSeries' | 'firstPoint' | 'lastPoint';

type SeriesFactsKind = 'trend' | 'bars' | 'bubbles';

interface StackTotal {
  total: number;
  point: NavigablePoint;
}

interface PointFormatObject {
  argumentText?: string;
  valueText?: string;
  percentText?: string;
  total?: number;
  sizeText?: string;
  openValueText?: string;
  highValueText?: string;
  lowValueText?: string;
  closeValueText?: string;
  rangeValue1Text?: string;
  rangeValue2Text?: string;
}

interface KeyboardScrollBar {
  getElement: () => Element;
  isVertical: () => boolean;
  getThumbPercent: () => number;
  scrollByKey: (keyName: string, event: KeyboardEvent) => boolean;
}

interface PointPosition {
  primary: number;
  secondary: number;
}

interface NavigableSeries {
  name?: string;
  type?: string;
  index?: number;
  getColor: () => string;
  isVisible: () => boolean;
  isStackedSeries: () => boolean;
  isFullStackedSeries: () => boolean;
  getStackName: () => string | null;
  getOptions: () => { widgetType?: string; sizeField?: string };
  getArgumentField: () => string;
  getValueFields: () => string[];
  _data?: { value?: unknown; size?: unknown }[];
  getAllPoints: () => NavigablePoint[];
  getVisiblePoints: () => NavigablePoint[];
  getPointsByKeys: (argument: unknown, argumentIndex?: number) => NavigablePoint[];
}

interface NavigablePoint {
  argument: unknown;
  initialValue: unknown;
  size?: number;
  series: NavigableSeries;
  hasValue: () => boolean;
  graphic?: PointGraphic | null;
  isVisible: () => boolean | undefined;
  isSelected: () => boolean;
  getMarkerVisibility: () => boolean | undefined;
  getTooltipParams: () => PointAnchor;
  getColor: () => string;
  _getFormatObject: (tooltip: unknown) => PointFormatObject;
}

function getPointValue(point: NavigablePoint): number {
  return Number(point.initialValue) || 0;
}

function compareByValue(first: NavigablePoint, second: NavigablePoint): number {
  return getPointValue(first) - getPointValue(second);
}

function getValuedPoints(series: NavigableSeries): NavigablePoint[] {
  return series.getAllPoints().filter((point) => point.hasValue());
}

function sumAbsolutePointValues(points: NavigablePoint[]): number {
  return points.reduce((sum, point) => sum + Math.abs(getPointValue(point)), 0);
}

function sumPointValues(points: NavigablePoint[]): number {
  return points.reduce((sum, point) => sum + getPointValue(point), 0);
}

function isStacked(series: NavigableSeries): boolean {
  return series.isStackedSeries() || series.isFullStackedSeries();
}

export class ChartKeyboardNavigation extends ItemKeyboardNavigation<NavigablePoint> {
  private readonly isPie: boolean;

  private focusedSeriesIndex = 0;

  private focusedArgument: unknown = undefined;

  private describedSeries: NavigableSeries | null = null;

  private scrollBarElement: Element | null = null;

  private shouldRestoreScrollBarFocus = false;

  constructor(chart: ThemeValue) {
    super(chart);
    this.isPie = chart._trackerType === PIE_TRACKER_TYPE;
  }

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizChart-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizChart-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizChart-instructions');
  }

  protected reset(): void {
    super.reset();
    this.focusedArgument = undefined;
    this.focusedSeriesIndex = 0;
    this.releaseScrollBar();
  }

  protected update(): void {
    super.update();
    this.prepareScrollBar();
  }

  protected handleKeyDown(event: EngineEvent): void {
    if (this.scrollBarElement && event.target === this.scrollBarElement) {
      this.handleScrollBarKeyDown(event);
      return;
    }
    super.handleKeyDown(event);
  }

  protected handleFocusIn(event: EngineEvent): void {
    super.handleFocusIn(event);
    if (this.isScrollBarFocusVisible(event.target)) {
      this.showScrollBarFocus();
    }
  }

  protected handleFocusOut(event: EngineEvent): void {
    if (this.scrollBarElement && event.target === this.scrollBarElement) {
      this.removeFocusRing();
      this.shouldRestoreScrollBarFocus = this.isRedrawing();
    }
    super.handleFocusOut(event);
  }

  private getScrollBar(): KeyboardScrollBar | null {
    const scrollBar = this.widget._scrollBar as KeyboardScrollBar | null | undefined;
    if (!scrollBar) {
      return null;
    }
    return this.widget._themeManager.getOptions('zoomAndPan').argumentAxis.pan ? scrollBar : null;
  }

  private prepareScrollBar(): void {
    const scrollBar = this.getScrollBar();
    const element = scrollBar?.getElement() ?? null;
    if (this.scrollBarElement !== element) {
      this.releaseScrollBar();
    }
    if (!scrollBar || !element) {
      return;
    }
    this.scrollBarElement = element;
    const axis = this.widget.getArgumentAxis();
    const range = this.getVisibleRangeTexts(axis);
    const attributes: Record<string, string | number> = {
      tabindex: 0,
      role: 'scrollbar',
      'aria-orientation': scrollBar.isVertical() ? 'vertical' : 'horizontal',
      'aria-label': this.getAxisLabel(axis, messageLocalization.format('vizChart-argumentAxis')),
      'aria-valuemin': 0,
      'aria-valuemax': SCROLL_BAR_VALUE_MAX,
      'aria-valuenow': scrollBar.getThumbPercent(),
      'aria-valuetext': range ? messageLocalization.format('vizChart-rangeValues', ...range) : '',
    };
    Object.entries(attributes).forEach(([name, value]) => {
      element.setAttribute(name, String(value));
    });
    $(element).css('outline', 'none');
    if (this.shouldRestoreScrollBarFocus) {
      this.shouldRestoreScrollBarFocus = false;
      if (isFocusLost()) {
        (element as SVGElement).focus();
      }
    }
  }

  private releaseScrollBar(): void {
    if (!this.scrollBarElement) {
      return;
    }
    removeAttributes(this.scrollBarElement, SCROLL_BAR_ATTRIBUTES);
    $(this.scrollBarElement).css('outline', '');
    this.scrollBarElement = null;
  }

  private handleScrollBarKeyDown(event: EngineEvent): void {
    const scrollBar = this.getScrollBar();
    const keyboardEvent = toKeyboardEvent(event);
    if (scrollBar?.scrollByKey(normalizeKeyName(keyboardEvent), keyboardEvent)) {
      event.preventDefault();
    }
  }

  private isScrollBarFocusVisible(target: unknown): boolean {
    return !!this.scrollBarElement && target === this.scrollBarElement
      && this.scrollBarElement.matches(':focus-visible');
  }

  private showScrollBarFocus(): void {
    if (!this.scrollBarElement) {
      return;
    }
    drawRectFocusRing(
      this.getRenderer(),
      this.createFocusRingGroup(),
      fitFocusRingBox(this.getRootRelativeRect(this.scrollBarElement), this.widget._canvas),
      this.getFocusRingColors(),
    );
  }

  protected hideItemIndicator(): void {
    super.hideItemIndicator();
    this.describedSeries = null;
  }

  protected getInteractiveLegend(): InteractiveLegend {
    const tracker = this.widget._tracker;
    return {
      isItemVisible: (item: LegendItemView): boolean => this.isLegendItemVisible(item),
      describeItem: (item: LegendItemView): string | undefined => this.describeLegendItem(item),
      activateItem: (item: LegendItemView, event: EngineEvent): void => {
        tracker._legendClick(item.tracker, event);
      },
      hoverItem: (_item: LegendItemView, rect): void => {
        tracker._hoverLegendItem(rect.x + rect.width / 2, rect.y + rect.height / 2);
      },
      clearHover: (): void => {
        tracker.clearHover();
      },
    };
  }

  private getAllSeries(): NavigableSeries[] {
    return (this.widget.series ?? []) as NavigableSeries[];
  }

  private getNavigableSeries(): NavigableSeries[] {
    return this.getAllSeries().filter(
      (series) => this.getNavigablePoints(series).length > 0,
    );
  }

  private getNavigablePoints(series: NavigableSeries): NavigablePoint[] {
    const points = series.getVisiblePoints().filter(
      (point) => point.isVisible() !== false,
    );
    if (this.isPie) {
      return points;
    }
    return points
      .map((point) => ({ point, position: this.getPointPosition(point) }))
      .sort((first, second) => first.position.primary - second.position.primary
        || first.position.secondary - second.position.secondary)
      .map(({ point }) => point);
  }

  private getPointPosition(point: NavigablePoint): PointPosition {
    if (point.series.getOptions().widgetType === POLAR_WIDGET_TYPE) {
      const angle = this.widget.getArgumentAxis().getTranslator().translate(point.argument);
      return { primary: angle, secondary: 0 };
    }
    const anchor = point.getTooltipParams();
    return this.widget._isRotated()
      ? { primary: anchor.y, secondary: anchor.x }
      : { primary: anchor.x, secondary: -anchor.y };
  }

  protected restoreFocusedItem(): NavigablePoint | null {
    const seriesList = this.getNavigableSeries();
    const series = seriesList[Math.min(this.focusedSeriesIndex, seriesList.length - 1)];
    if (!series) {
      return null;
    }
    const points = this.getNavigablePoints(series);
    if (this.focusedItem && points.includes(this.focusedItem)) {
      return this.focusedItem;
    }
    return points.find((point) => this.isSameArgument(point.argument, this.focusedArgument))
      ?? points[0];
  }

  private isSameArgument(first: unknown, second: unknown): boolean {
    return first !== undefined && second !== undefined
      && (first as object).valueOf() === (second as object).valueOf();
  }

  private getPlotDirection(keyName: string): PlotDirection | null {
    const isRotated = !this.isPie && !!this.widget._isRotated();
    const isAnticlockwise = this.isPie
      && this.widget.option('segmentsDirection') === ANTICLOCKWISE_DIRECTION;
    switch (keyName) {
      case 'rightArrow':
        if (isRotated) {
          return 'nextSeries';
        }
        return isAnticlockwise ? 'previousPoint' : 'nextPoint';
      case 'leftArrow':
        if (isRotated) {
          return 'previousSeries';
        }
        return isAnticlockwise ? 'nextPoint' : 'previousPoint';
      case 'downArrow':
        return isRotated ? 'nextPoint' : 'nextSeries';
      case 'upArrow':
        return isRotated ? 'previousPoint' : 'previousSeries';
      case 'home':
        return 'firstPoint';
      case 'end':
        return 'lastPoint';
      default:
        return null;
    }
  }

  protected isNavigationKey(keyName: string): boolean {
    return this.getPlotDirection(keyName) !== null;
  }

  protected getFirstItem(): NavigablePoint | undefined {
    const [series] = this.getNavigableSeries();
    if (!series) {
      return undefined;
    }
    this.focusedSeriesIndex = 0;
    return this.getNavigablePoints(series)[0];
  }

  protected getNextItem(current: NavigablePoint, keyName: string): NavigablePoint | undefined {
    const seriesList = this.getNavigableSeries();
    const seriesIndex = Math.max(seriesList.indexOf(current.series), 0);
    const points = this.getNavigablePoints(seriesList[seriesIndex]);
    const pointIndex = Math.max(points.indexOf(current), 0);

    switch (this.getPlotDirection(keyName)) {
      case 'nextPoint':
      case 'previousPoint': {
        const step = this.getPlotDirection(keyName) === 'nextPoint' ? 1 : -1;
        const nextIndex = this.isPie
          ? (pointIndex + step + points.length) % points.length
          : Math.min(Math.max(pointIndex + step, 0), points.length - 1);
        return points[nextIndex];
      }
      case 'firstPoint':
        return points[0];
      case 'lastPoint':
        return points[points.length - 1];
      case 'nextSeries':
      case 'previousSeries': {
        const step = this.getPlotDirection(keyName) === 'nextSeries' ? 1 : -1;
        const targetSeries = seriesList[seriesIndex + step];
        if (!targetSeries) {
          return undefined;
        }
        this.focusedSeriesIndex = seriesIndex + step;
        return this.findCounterpart(current, targetSeries);
      }
      default:
        return undefined;
    }
  }

  private findCounterpart(point: NavigablePoint, series: NavigableSeries): NavigablePoint {
    const points = this.getNavigablePoints(series);
    const sameArgument = points.find(
      (candidate) => this.isSameArgument(candidate.argument, point.argument),
    );
    if (sameArgument || this.isPie) {
      return sameArgument ?? points[0];
    }
    const { primary } = this.getPointPosition(point);
    const distanceTo = (candidate: NavigablePoint): number => Math.abs(
      this.getPointPosition(candidate).primary - primary,
    );
    return points.reduce((nearest, candidate) => (
      distanceTo(candidate) < distanceTo(nearest) ? candidate : nearest
    ), points[0]);
  }

  protected showItem(point: NavigablePoint): void {
    const tracker = this.widget._tracker;
    this.focusedArgument = point.argument;
    this.focusedSeriesIndex = Math.max(this.getNavigableSeries().indexOf(point.series), 0);

    tracker.clearHover();
    tracker._setHoveredPoint(point);
    if (this.widget._tooltip.isEnabled()) {
      tracker._showTooltip(point);
    }
  }

  protected hideItem(): void {
    this.widget._tracker.clearHover();
  }

  protected activateItem(
    point: NavigablePoint,
    event: EngineEvent,
    keyboardEvent: KeyboardEvent,
  ): void {
    const isEnter = normalizeKeyName(keyboardEvent) === 'enter';
    if (!this.isPie && isEnter && keyboardEvent.shiftKey) {
      this.widget._eventTrigger('argumentAxisClick', { argument: point.argument, event });
    } else if (!this.isPie && isEnter && isCommandKeyPressed(keyboardEvent)) {
      this.widget._eventTrigger('seriesClick', { target: point.series, event });
    } else {
      this.widget._tracker._pointClick(point, event);
    }
  }

  private describePointContent(point: NavigablePoint, formatObject: PointFormatObject): string {
    const customizeDescription = this.widget.option('accessibility.customizePointDescription');
    if (isFunction(customizeDescription)) {
      const text = customizeDescription.call(formatObject, formatObject);
      if (isDefinedText(text)) {
        return text;
      }
    }

    if (this.isPie) {
      return joinPhrases([
        this.getNavigableSeries().length > 1 ? point.series.name : undefined,
        `${formatObject.argumentText}: ${formatObject.valueText}`,
        formatObject.percentText,
      ]);
    }

    const parts: (string | undefined)[] = [point.series.name, formatObject.argumentText];
    if (isDefinedText(formatObject.openValueText)) {
      parts.push(messageLocalization.format(
        'vizChart-financialValues',
        formatObject.openValueText,
        formatObject.highValueText,
        formatObject.lowValueText,
        formatObject.closeValueText,
      ));
    } else if (isDefinedText(formatObject.rangeValue1Text)) {
      parts.push(messageLocalization.format(
        'vizChart-rangeValues',
        formatObject.rangeValue1Text,
        formatObject.rangeValue2Text,
      ));
    } else {
      parts.push(formatObject.valueText);
    }
    if (isDefinedText(formatObject.sizeText)) {
      parts.push(messageLocalization.format('vizChart-size', formatObject.sizeText));
    }
    const seriesType = point.series.type ?? '';
    if (seriesType.startsWith(FULL_STACKED_TYPE_PREFIX)) {
      parts.push(formatObject.percentText);
    } else if (seriesType.startsWith(STACKED_TYPE_PREFIX) && formatObject.total !== undefined) {
      parts.push(messageLocalization.format('vizChart-total', this.formatValue(adjust(formatObject.total))));
    }
    return joinPhrases(parts);
  }

  private describeSeries(series: NavigableSeries): string | undefined {
    const customizeDescription = this.widget.option('accessibility.customizeSeriesDescription');
    if (!isFunction(customizeDescription)) {
      return undefined;
    }
    const seriesInfo = {
      seriesName: series.name,
      seriesIndex: series.index,
      seriesColor: series.getColor(),
    };
    const text = customizeDescription.call(seriesInfo, seriesInfo);
    return isDefinedText(text) ? text : undefined;
  }

  private describeLegendItem(item: LegendItemView): string | undefined {
    const series = this.isPie ? undefined : this.getAllSeries()[item.tracker.id ?? -1];
    return series ? this.describeSeries(series) : undefined;
  }

  protected describeItem(point: NavigablePoint): string {
    const formatObject = point._getFormatObject(this.widget._tooltip);
    const points = this.getNavigablePoints(point.series);
    const isEnteringSeries = point.series !== this.describedSeries;
    this.describedSeries = point.series;
    return joinSentences([
      isEnteringSeries ? this.describeSeries(point.series) : undefined,
      joinPhrases([
        this.describePointContent(point, formatObject),
        point.isSelected() ? messageLocalization.format('vizChart-selected') : undefined,
        messageLocalization.format('vizChart-pointPosition', points.indexOf(point) + 1, points.length),
      ]),
    ]);
  }

  private getAxisLabel(axis: ThemeValue, caption: string): string {
    const title = getTitleText(axis.getOptions().title);
    return isDefinedText(title) ? `${caption} ${title}` : caption;
  }

  private getVisibleRangeTexts(axis: ThemeValue): [string, string] | undefined {
    const range = axis.visualRange();
    if (range?.startValue === undefined || range?.endValue === undefined) {
      return undefined;
    }
    const labelOptions = axis.getOptions().label;
    return [
      axis.formatLabel(this.roundRangeBound(axis, range.startValue), labelOptions) as string,
      axis.formatLabel(this.roundRangeBound(axis, range.endValue), labelOptions) as string,
    ];
  }

  private roundRangeBound(axis: ThemeValue, value: ThemeValue): ThemeValue {
    const tickInterval = axis.getTickInterval();
    const isLinearNumber = typeof value === 'number' && axis.getOptions().type !== axesConstants.logarithmic;
    if (!isLinearNumber || !(tickInterval > 0)) {
      return value;
    }
    const step = 10 ** Number(getPower(tickInterval * RANGE_BOUND_STEP_SHARE));
    return adjust(Math.round(value / step) * step, step);
  }

  private describeAxis(axis: ThemeValue, caption: string): string {
    if (!axis) {
      return '';
    }
    const label = this.getAxisLabel(axis, caption);
    const range = this.getVisibleRangeTexts(axis);
    return joinPhrases([
      range ? messageLocalization.format('vizChart-axisRange', label, ...range) : label,
      ...this.describeAxisBreaks(axis),
    ]);
  }

  private describeAxisBreaks(axis: ThemeValue): string[] {
    const breaks = (axis._initialBreaks ?? []) as AxisBreak[];
    const labelOptions = axis.getOptions().label;
    return breaks.map(({ from, to }) => messageLocalization.format(
      'vizChart-axisBreak',
      axis.formatLabel(this.roundRangeBound(axis, from), labelOptions),
      axis.formatLabel(this.roundRangeBound(axis, to), labelOptions),
    ));
  }

  private isDiscreteArgumentAxis(): boolean {
    return this.widget.getArgumentAxis()?.getOptions().type === DISCRETE_AXIS_TYPE;
  }

  private getArgumentCategories(): unknown[] {
    const { categories } = this.widget.getArgumentAxis().getTranslator().getBusinessRange();
    return (categories ?? []) as unknown[];
  }

  private describeCategoryCount(): string | undefined {
    if (!this.isDiscreteArgumentAxis()) {
      return undefined;
    }
    return messageLocalization.format('vizChart-categoryCount', this.getArgumentCategories().length);
  }

  private getArgumentOrder(): (point: NavigablePoint) => number {
    if (!this.isDiscreteArgumentAxis()) {
      return (point) => Number((point.argument as object).valueOf());
    }
    const categoryIndexes = new Map(this.getArgumentCategories().map(
      (category, index) => [(category as object).valueOf(), index],
    ));
    return (point) => categoryIndexes.get((point.argument as object).valueOf()) ?? -1;
  }

  private getPointsInArgumentOrder(series: NavigableSeries): NavigablePoint[] {
    const getOrder = this.getArgumentOrder();
    return series.getAllPoints()
      .map((point) => ({ point, order: getOrder(point) }))
      .sort((first, second) => first.order - second.order)
      .map(({ point }) => point);
  }

  private getFormatObject(point: NavigablePoint): PointFormatObject {
    return point._getFormatObject(this.widget._tooltip);
  }

  private describePointFact(messageKey: string, point: NavigablePoint): string {
    const { valueText, argumentText } = this.getFormatObject(point);
    return messageLocalization.format(messageKey, valueText, argumentText);
  }

  private describeValues(points: NavigablePoint[], withEnds: boolean): (string | undefined)[] {
    const byValue = [...points].sort(compareByValue);
    const extremes = [
      this.describePointFact('vizChart-seriesLowest', byValue[0]),
      this.describePointFact('vizChart-seriesHighest', byValue[byValue.length - 1]),
    ];
    if (!withEnds) {
      return extremes;
    }
    const first = points[0];
    const last = points[points.length - 1];
    return [
      messageLocalization.format('vizChart-seriesStart', this.getFormatObject(first).valueText),
      ...extremes,
      messageLocalization.format('vizChart-seriesEnd', this.getFormatObject(last).valueText),
      points.length > 1 ? this.describeChange(first, last) : undefined,
    ];
  }

  private formatSigned(value: number, text: string): string {
    return value > 0 ? `+${text}` : text;
  }

  private describeChange(first: NavigablePoint, last: NavigablePoint): string {
    const firstValue = getPointValue(first);
    const change = getPointValue(last) - firstValue;
    const changeText = this.formatSigned(change, this.formatValue(adjust(change)));
    if (!firstValue) {
      return messageLocalization.format('vizChart-seriesChange', changeText);
    }
    const share = change / Math.abs(firstValue);
    return messageLocalization.format(
      'vizChart-seriesChangePercent',
      changeText,
      this.formatSigned(share, this.formatPercent(share)),
    );
  }

  private describeBubbles(
    series: NavigableSeries,
    points: NavigablePoint[],
  ): (string | undefined)[] {
    const bySize = [...points].sort((first, second) => Number(first.size) - Number(second.size));
    const describeBubble = (messageKey: string, point: NavigablePoint): string => {
      const { sizeText, argumentText, valueText } = this.getFormatObject(point);
      return messageLocalization.format(messageKey, sizeText, argumentText, valueText);
    };
    const { sizeField } = series.getOptions();
    const bubblesWithoutSizeCount = (series._data ?? [])
      .filter((item) => !isDefined(item.size)).length;
    return [
      messageLocalization.format('vizChart-bubbleArgumentField', series.getArgumentField()),
      messageLocalization.format('vizChart-bubbleValueField', series.getValueFields()[0]),
      isDefinedText(sizeField)
        ? messageLocalization.format('vizChart-bubbleSizeField', sizeField)
        : undefined,
      describeBubble('vizChart-smallestBubble', bySize[0]),
      describeBubble('vizChart-largestBubble', bySize[bySize.length - 1]),
      bubblesWithoutSizeCount ? messageLocalization.format('vizChart-bubbleWithoutSizeCount', bubblesWithoutSizeCount) : undefined,
    ];
  }

  private describeEmptyPoints(points: NavigablePoint[]): string | undefined {
    if (!points.length) {
      return undefined;
    }
    if (points.length > MAX_LISTED_EMPTY_ARGUMENTS) {
      return messageLocalization.format('vizChart-emptyPointCount', points.length);
    }
    const argumentTexts = points.map((point) => this.getFormatObject(point).argumentText);
    return messageLocalization.format('vizChart-emptyArguments', argumentTexts.join(', '));
  }

  private formatPercent(value: number): string {
    return String(this.widget._tooltip.formatValue(value, 'percent'));
  }

  private describeSeriesFacts(series: NavigableSeries, stackedTotal: number): string | undefined {
    const kind = SERIES_FACTS_KINDS[SERIES_TYPE_MESSAGE_KEYS[series.type ?? '']];
    const points = this.getPointsInArgumentOrder(series);
    const valuedPoints = points.filter((point) => point.hasValue());
    if (!kind || !valuedPoints.length) {
      return undefined;
    }
    const facts: (string | undefined)[] = kind === 'bubbles'
      ? this.describeBubbles(series, valuedPoints)
      : this.describeValues(valuedPoints, kind === 'trend');
    if (isStacked(series) && stackedTotal) {
      const share = sumAbsolutePointValues(valuedPoints) / stackedTotal;
      facts.push(messageLocalization.format('vizChart-seriesShare', this.formatPercent(share)));
    }
    facts.push(this.describeEmptyPoints(points.filter((point) => !point.hasValue())));
    return messageLocalization.format('vizChart-seriesFacts', series.name, joinPhrases(facts));
  }

  private describeStackTotals(
    seriesOfStack: NavigableSeries[],
    shouldNameSeries: boolean,
  ): string | undefined {
    const totals = new Map<unknown, StackTotal>();
    seriesOfStack.flatMap(getValuedPoints).forEach((point) => {
      const argument = (point.argument as object).valueOf();
      const current = totals.get(argument);
      totals.set(argument, {
        total: (current?.total ?? 0) + getPointValue(point),
        point: current?.point ?? point,
      });
    });
    if (!totals.size) {
      return undefined;
    }
    const byTotal = [...totals.values()].sort((first, second) => first.total - second.total);
    const describeTotal = (messageKey: string, { total, point }: StackTotal): string => (
      messageLocalization.format(
        messageKey,
        this.formatValue(adjust(total)),
        this.getFormatObject(point).argumentText,
      )
    );
    const facts = joinPhrases([
      messageLocalization.format('vizChart-total', this.formatValue(adjust(sumPointValues(seriesOfStack.flatMap(getValuedPoints))))),
      describeTotal('vizChart-seriesLowest', byTotal[0]),
      describeTotal('vizChart-seriesHighest', byTotal[byTotal.length - 1]),
    ]);
    if (!shouldNameSeries) {
      return messageLocalization.format('vizChart-stackTotals', facts);
    }
    const names = seriesOfStack.map((series) => series.name).filter(isDefinedText).join(', ');
    return messageLocalization.format('vizChart-stackTotalsOf', names, facts);
  }

  private describeStacks(seriesList: NavigableSeries[]): (string | undefined)[] {
    const stackedSeries = seriesList.filter((series) => series.isStackedSeries());
    const points = stackedSeries.flatMap(getValuedPoints);
    if (!points.length) {
      return [];
    }
    const stacks = new Map<string | null, NavigableSeries[]>();
    stackedSeries.forEach((series) => {
      const stackName = series.getStackName();
      stacks.set(stackName, [...stacks.get(stackName) ?? [], series]);
    });
    const byValue = [...points].sort(compareByValue);
    const largestSegment = byValue[byValue.length - 1];
    const { argumentText, valueText } = this.getFormatObject(largestSegment);
    return [
      ...[...stacks.values()].map((seriesOfStack) => this.describeStackTotals(
        seriesOfStack,
        stacks.size > 1,
      )),
      messageLocalization.format(
        'vizChart-largestSegment',
        largestSegment.series.name,
        argumentText,
        valueText,
      ),
    ];
  }

  private describeSlices(points: NavigablePoint[]): (string | undefined)[] {
    const zeroSlices = points.filter((point) => getPointValue(point) === 0);
    const zeroSliceNames = zeroSlices.map((point) => this.getFormatObject(point).argumentText);
    return [
      ...this.describeShareExtremes(points.filter((point) => getPointValue(point) !== 0)),
      zeroSlices.length
        ? messageLocalization.format('vizChart-zeroSlices', zeroSliceNames.join(', '))
        : undefined,
    ];
  }

  private describeShareExtremes(points: NavigablePoint[]): string[] {
    if (points.length < 2) {
      return [];
    }
    const byValue = [...points].sort(compareByValue);
    const describeShare = (messageKey: string, point: NavigablePoint): string => {
      const { argumentText, percentText } = this.getFormatObject(point);
      return messageLocalization.format(messageKey, argumentText, percentText);
    };
    return [
      describeShare('vizChart-largestShare', byValue[byValue.length - 1]),
      describeShare('vizChart-smallestShare', byValue[0]),
    ];
  }

  private describeSeriesList(seriesList: NavigableSeries[]): string {
    const names = seriesList.map((series) => series.name).filter(isDefinedText).join(', ');
    return messageLocalization.format('vizChart-seriesSummary', seriesList.length, names);
  }

  private describePie(seriesList: NavigableSeries[]): string[] {
    if (seriesList.length === 1) {
      const points = this.getNavigablePoints(seriesList[0]);
      return [joinPhrases([
        messageLocalization.format('vizChart-sliceSummary', points.length, this.formatValue(adjust(sumPointValues(points)))),
        ...this.describeSlices(points),
      ])];
    }
    return [
      this.describeSeriesList(seriesList),
      ...seriesList.map((series) => {
        const points = this.getNavigablePoints(series);
        return messageLocalization.format('vizChart-seriesFacts', series.name, joinPhrases([
          messageLocalization.format('vizChart-total', this.formatValue(adjust(sumPointValues(points)))),
          ...this.describeSlices(points),
        ]));
      }),
    ];
  }

  private getSeriesTypeName(series: NavigableSeries): string {
    const type = series.type ?? '';
    const messageKey = SERIES_TYPE_MESSAGE_KEYS[type];
    return messageKey ? messageLocalization.format(messageKey) : type;
  }

  private describeTypes(seriesList: NavigableSeries[]): string | undefined {
    const typeNames = [...new Set(seriesList.map((series) => this.getSeriesTypeName(series)))]
      .filter(isDefinedText);
    return typeNames.length
      ? messageLocalization.format('vizChart-typeSummary', typeNames.join(', '))
      : undefined;
  }

  protected getShortName(): string {
    const seriesList = this.getAllSeries().filter((series) => series.isVisible());
    return joinSentences([this.getTitle(), this.describeTypes(seriesList)]);
  }

  protected describeWidget(): string {
    const seriesList = this.getAllSeries().filter((series) => series.isVisible());
    const parts: (string | undefined)[] = [this.getTitle(), this.describeTypes(seriesList)];

    if (this.isPie) {
      parts.push(...this.describePie(seriesList));
      return joinSentences(parts);
    }

    const valueAxisCaption = messageLocalization.format('vizChart-valueAxis');
    const valueAxes = (this.widget._valueAxes ?? []) as ThemeValue[];
    const stackedPoints = seriesList.filter(isStacked).flatMap(getValuedPoints);
    const stackedTotal = sumAbsolutePointValues(stackedPoints);
    parts.push(
      this.describeSeriesList(seriesList),
      this.describeAxis(this.widget.getArgumentAxis(), messageLocalization.format('vizChart-argumentAxis')),
      this.describeCategoryCount(),
      ...valueAxes.map((axis) => this.describeAxis(axis, valueAxisCaption)),
      ...seriesList.map((series) => this.describeSeriesFacts(series, stackedTotal)),
      ...this.describeStacks(seriesList),
    );
    return joinSentences(parts);
  }

  protected drawItemFocusRing(point: NavigablePoint, group: SvgElementInstance): void {
    this.drawPointFocusRing(point, group);
  }

  private isLegendItemVisible(item: LegendItemView): boolean {
    const seriesList = this.getAllSeries();
    if (this.isPie) {
      return seriesList.some((series) => series
        .getPointsByKeys(item.tracker.argument, item.tracker.argumentIndex)
        .some((point) => point.isVisible()));
    }
    return seriesList[item.tracker.id ?? -1]?.isVisible() ?? true;
  }
}
