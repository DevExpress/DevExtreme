import messageLocalization from '@ts/core/localization/message';
import { renderer as $ } from '@ts/core/renderer';
import { isDefined } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { normalizeKeyName } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { drawRectFocusRing } from '@ts/viz/core/focus_ring';
import {
  joinSentences,
  removeAttributes,
  toKeyboardEvent,
  VizKeyboardNavigation,
} from '@ts/viz/core/keyboard_navigation';
import { formatValue } from '@ts/viz/range_selector/common';
import type Slider from '@ts/viz/range_selector/slider';

type ScaleValue = number | string | Date;

interface ThumbBounds {
  min: ScaleValue;
  max: ScaleValue;
}

const DISCRETE_AXIS_TYPE = 'discrete';
const START_THUMB_INDEX = 0;
const THUMB_MESSAGE_KEYS = ['vizRangeSelector-start', 'vizRangeSelector-end'];
const THUMB_ATTRIBUTES = [
  'tabindex',
  'role',
  'aria-label',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuenow',
  'aria-valuetext',
];
const INCREASE_KEYS = ['rightArrow', 'upArrow'];
const DECREASE_KEYS = ['leftArrow', 'downArrow'];

export class RangeSelectorKeyboardNavigation extends VizKeyboardNavigation {
  private isThumbFocusShown = false;

  protected getRootAttributes(): Record<string, string | number> {
    return { role: 'group' };
  }

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizRangeSelector-defaultLabel');
  }

  protected getLabel(): string {
    return super.getLabel(true);
  }

  protected describeWidget(): string {
    const values = this.getSelectedValues();
    return joinSentences([
      this.getTitle(),
      values
        ? messageLocalization.format(
          'vizRangeSelector-selectedRange',
          this.formatThumbValue(0, values[0]),
          this.formatThumbValue(1, values[1]),
        )
        : undefined,
    ]);
  }

  protected update(): void {
    const values = this.getSelectedValues();
    if (!values) {
      this.releaseThumbs();
      return;
    }
    this.getSliders().forEach((_, index) => this.updateThumb(index, values));
    this.redrawFocusRing();
  }

  protected reset(): void {
    this.isThumbFocusShown = false;
    this.releaseThumbs();
  }

  protected redrawFocusRing(): void {
    const index = this.findThumbIndex(this.getActiveElement());
    if (index >= 0 && this.isThumbFocusShown) {
      this.drawThumbFocusRing(index);
    }
  }

  protected handleKeyDown(event: EngineEvent): void {
    const index = this.findThumbIndex(event.target);
    const values = this.getSelectedValues();
    if (index < 0 || !values) {
      return;
    }
    const target = this.getKeyTarget(index, values, normalizeKeyName(toKeyboardEvent(event)));
    if (!isDefined(target)) {
      return;
    }
    event.preventDefault();
    this.isThumbFocusShown = true;
    const nextValues = [...values];
    nextValues[index] = target;
    this.widget.setValue(nextValues, event);
    this.drawThumbFocusRing(index);
  }

  protected handleFocusIn(event: EngineEvent): void {
    super.handleFocusIn(event);
    const index = this.findThumbIndex(event.target);
    if (index >= 0 && (event.target as Element).matches(':focus-visible')) {
      this.isThumbFocusShown = true;
      this.drawThumbFocusRing(index);
    }
  }

  protected handleFocusOut(event: EngineEvent): void {
    if (this.findThumbIndex(event.target) >= 0) {
      this.isThumbFocusShown = false;
      this.removeFocusRing();
    }
    super.handleFocusOut(event);
  }

  private getSliders(): Slider[] {
    return (this.widget._slidersController.getTrackerTargets()?.sliders ?? []) as Slider[];
  }

  private getThumbElement(index: number): Element {
    return this.getSliders()[index].getSliderTracker().element as Element;
  }

  private findThumbIndex(target: unknown): number {
    if (!target) {
      return -1;
    }
    return this.getSliders().findIndex((slider) => slider.getSliderTracker().element === target);
  }

  private getTranslator(): ThemeValue {
    return this.widget._axis.getTranslator();
  }

  private isDiscrete(): boolean {
    return this.getTranslator().getBusinessRange().axisType === DISCRETE_AXIS_TYPE;
  }

  private getCategories(): ScaleValue[] {
    const categories = this.getTranslator().getBusinessRange().categories ?? [];
    return categories as ScaleValue[];
  }

  private getSelectedValues(): ScaleValue[] | null {
    if (!this.getSliders().length || this.getTranslator().getBusinessRange().isEmpty()) {
      return null;
    }
    const { startValue, endValue } = this.widget._slidersController.getSelectedRange();
    return isDefined(startValue) && isDefined(endValue) ? [startValue, endValue] : null;
  }

  private getRank(value: ScaleValue): number {
    if (this.isDiscrete()) {
      return this.getCategories().findIndex((category) => category.valueOf() === value.valueOf());
    }
    return Number(value.valueOf());
  }

  private getScaleBounds(): ScaleValue[] {
    if (this.isDiscrete()) {
      const categories = this.getCategories();
      return [categories[0], categories[categories.length - 1]];
    }
    const { minVisible, maxVisible } = this.getTranslator().getBusinessRange();
    return [minVisible, maxVisible] as ScaleValue[];
  }

  private getStepValues(isMajor: boolean): ScaleValue[] {
    const axis = this.widget._axis;
    const majorTicksValues = axis.getTicksValues().majorTicksValues as ScaleValue[];
    if (this.isDiscrete()) {
      return isMajor ? majorTicksValues : this.getCategories();
    }
    const ticks: ScaleValue[] = isMajor ? majorTicksValues : axis.getFullTicks();
    return [...this.getScaleBounds(), ...ticks]
      .sort((first, second) => this.getRank(first) - this.getRank(second));
  }

  private findStepValue(
    current: ScaleValue,
    isMajor: boolean,
    isIncrease: boolean,
  ): ScaleValue | undefined {
    const currentRank = this.getRank(current);
    const values = this.getStepValues(isMajor);
    return isIncrease
      ? values.find((value) => this.getRank(value) > currentRank)
      : [...values].reverse().find((value) => this.getRank(value) < currentRank);
  }

  private pickCloser(first: ScaleValue, second: ScaleValue, direction: number): ScaleValue {
    return this.getRank(first) * direction < this.getRank(second) * direction ? first : second;
  }

  private getThumbBounds(index: number, values: ScaleValue[]): ThumbBounds {
    const translator = this.getTranslator();
    const { _minRange: minRange, _maxRange: maxRange } = this.widget._slidersController;
    const canLimitRange = !translator.isValueProlonged;
    const isStart = index === START_THUMB_INDEX;
    const direction = isStart ? -1 : 1;
    const otherValue = values[1 - index];
    const [scaleStart, scaleEnd] = this.getScaleBounds();
    const scaleEdge = isStart ? scaleStart : scaleEnd;

    const innerBound = canLimitRange && minRange
      ? translator.add(otherValue, minRange, direction)
      : otherValue;
    const outerBound = canLimitRange && maxRange
      ? this.pickCloser(scaleEdge, translator.add(otherValue, maxRange, direction), direction)
      : scaleEdge;

    return isStart
      ? { min: outerBound, max: innerBound }
      : { min: innerBound, max: outerBound };
  }

  private clamp(value: ScaleValue, { min, max }: ThumbBounds): ScaleValue {
    if (this.getRank(value) < this.getRank(min)) {
      return min;
    }
    if (this.getRank(value) > this.getRank(max)) {
      return max;
    }
    return value;
  }

  private getKeyTarget(
    index: number,
    values: ScaleValue[],
    keyName: string,
  ): ScaleValue | undefined {
    const bounds = this.getThumbBounds(index, values);
    const current = values[index];
    const isIncrease = INCREASE_KEYS.includes(keyName) || keyName === 'pageUp';
    const isDecrease = DECREASE_KEYS.includes(keyName) || keyName === 'pageDown';
    const isMajor = keyName === 'pageUp' || keyName === 'pageDown';

    if (keyName === 'home') {
      return bounds.min;
    }
    if (keyName === 'end') {
      return bounds.max;
    }
    if (isIncrease || isDecrease) {
      return this.clamp(this.findStepValue(current, isMajor, isIncrease) ?? current, bounds);
    }
    return undefined;
  }

  private formatThumbValue(index: number, value: ScaleValue): string {
    return formatValue(value, this.getSliders()[index]._standaloneFormatOptions);
  }

  private updateThumb(index: number, values: ScaleValue[]): void {
    const { min, max } = this.getThumbBounds(index, values);
    $(this.getThumbElement(index))
      .attr({
        tabindex: 0,
        role: 'slider',
        'aria-label': messageLocalization.format(THUMB_MESSAGE_KEYS[index]),
        'aria-valuemin': this.getRank(min),
        'aria-valuemax': this.getRank(max),
        'aria-valuenow': this.getRank(values[index]),
        'aria-valuetext': this.formatThumbValue(index, values[index]),
      })
      .css('outline', 'none');
  }

  private releaseThumbs(): void {
    this.getSliders().forEach((_, index) => {
      const element = this.getThumbElement(index);
      removeAttributes(element, THUMB_ATTRIBUTES);
      $(element).css('outline', '');
    });
  }

  private drawThumbFocusRing(index: number): void {
    this.removeFocusRing();
    const sliderGroup = this.getSliders()[index]._sliderGroup;
    const box = sliderGroup.getBBox();
    drawRectFocusRing(
      this.getRenderer(),
      this.createFocusRingGroup(sliderGroup),
      box,
      this.getFocusRingColors(),
    );
  }
}
