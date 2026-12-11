import messageLocalization from '@ts/core/localization/message';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import type { FocusablePoint } from '@ts/viz/core/keyboard_navigation';
import {
  describePosition,
  getListNeighbor,
  isListNavigationKey,
  joinPhrases,
  joinSentences,
  SERIES_TYPE_MESSAGE_KEYS,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { formatTooltipValue } from '@ts/viz/core/tooltip';

const WINLOSS_TYPE = 'winloss';

interface SparklinePoint extends FocusablePoint {
  index: number;
  argument: unknown;
  value: unknown;
}

export function formatSparklineValue(
  widget: ThemeValue,
  value: unknown,
  specialFormat?: string,
): string {
  return formatTooltipValue(widget._getOption('tooltip'), value, specialFormat);
}

export class SparklineKeyboardNavigation extends ItemKeyboardNavigation<SparklinePoint> {
  private focusedIndex = 0;

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizSparkline-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizSparkline-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizSparkline-instructions');
  }

  private getPoints(): SparklinePoint[] {
    return (this.widget._series?.getPoints() ?? []) as SparklinePoint[];
  }

  protected isNavigationKey(keyName: string): boolean {
    return isListNavigationKey(keyName);
  }

  protected getFirstItem(): SparklinePoint | undefined {
    return this.getPoints()[0];
  }

  protected getNextItem(current: SparklinePoint, keyName: string): SparklinePoint | undefined {
    return getListNeighbor(this.getPoints(), current, keyName);
  }

  protected restoreFocusedItem(): SparklinePoint | null {
    const points = this.getPoints();
    return points[Math.min(this.focusedIndex, points.length - 1)] ?? null;
  }

  protected showItem(point: SparklinePoint): void {
    this.focusedIndex = Math.max(this.getPoints().indexOf(point), 0);
    this.widget._showTooltip();
  }

  protected hideItem(): void {
    this.widget._hideTooltip();
  }

  protected drawItemFocusRing(point: SparklinePoint, group: SvgElementInstance): void {
    this.drawPointFocusRing(point, group);
  }

  protected formatValue(value: unknown): string {
    return formatSparklineValue(this.widget, value);
  }

  private getDataItems(): Record<string, unknown>[] {
    const dataSource = this.widget._winlossDataSource ?? this.widget._simpleDataSource ?? [];
    return dataSource as Record<string, unknown>[];
  }

  private hasArguments(): boolean {
    const [firstItem] = this.widget._dataSourceItems() ?? [];
    return typeof firstItem === 'object' && firstItem !== null;
  }

  private getMarks(point: SparklinePoint): string[] {
    const { minIndexes, maxIndexes } = this.widget._minMaxIndexes;
    const points = this.getPoints();
    const marks: [boolean, string][] = [
      [minIndexes.includes(point.index), 'vizSparkline-minimum'],
      [maxIndexes.includes(point.index), 'vizSparkline-maximum'],
      [point === points[0], 'vizSparkline-first'],
      [point === points[points.length - 1], 'vizSparkline-last'],
    ];
    return marks
      .filter(([isMarked]) => isMarked)
      .map(([, messageKey]) => messageLocalization.format(messageKey));
  }

  protected describeItem(point: SparklinePoint): string {
    const { valueField } = this.widget._allOptions;
    return joinPhrases([
      this.hasArguments() ? formatSparklineValue(this.widget, point.argument, 'argument') : undefined,
      this.formatValue(this.getDataItems()[point.index]?.[valueField]),
      ...this.getMarks(point),
      describePosition(this.getPoints(), point),
    ]);
  }

  private getTypeText(): string {
    const { type } = this.widget._allOptions;
    return messageLocalization.format(type === WINLOSS_TYPE
      ? 'vizSparkline-typeWinloss'
      : SERIES_TYPE_MESSAGE_KEYS[type]);
  }

  protected describeWidget(): string {
    const points = this.getPoints();
    const parts = [
      messageLocalization.format('vizChart-typeSummary', this.getTypeText()),
      messageLocalization.format('vizSparkline-pointCount', points.length),
    ];
    if (points.length) {
      this.widget._getTooltip();
      const {
        minValue, maxValue, firstValue, lastValue,
      } = this.widget._getTooltipData();
      parts.push(
        messageLocalization.format('vizSparkline-range', minValue, maxValue),
        messageLocalization.format('vizSparkline-startEnd', firstValue, lastValue),
      );
    }
    return joinSentences(parts);
  }
}
