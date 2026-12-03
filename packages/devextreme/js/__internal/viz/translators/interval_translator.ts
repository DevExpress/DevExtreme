/* eslint-disable @typescript-eslint/init-declarations */

import { dateUtils } from '@ts/core/utils/date';
import { adjust } from '@ts/core/utils/math';
import { isDefined, isNumeric as isNumber } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Translator2DInstance } from '@ts/viz/translators/translator2d';

type IntervalTranslator = Translator2DInstance & {
  _intervalize: (value: ThemeValue, interval: ThemeValue) => ThemeValue;
  _parse: (value: ThemeValue) => number | Date;
  _to: (value: ThemeValue, skipRound?: boolean) => number;
  isValid: (value: ThemeValue, interval?: ThemeValue) => boolean;
  to: (bp: ThemeValue, direction?: number, skipRound?: boolean, interval?: ThemeValue) => number;
};

const { floor } = Math;

export default {
  _intervalize(this: IntervalTranslator, value: ThemeValue, interval: ThemeValue): ThemeValue {
    let intervalValue = value;
    if (!isDefined(intervalValue)) {
      return undefined;
    }
    if (this._businessRange.dataType === 'datetime') {
      if (isNumber(intervalValue)) {
        intervalValue = new Date(intervalValue);
      } else {
        intervalValue = new Date(intervalValue.getTime());
      }
      intervalValue = dateUtils.correctDateWithUnitBeginning(
        intervalValue,
        interval,
        null,
        this._options.firstDayOfWeek,
      );
    } else {
      intervalValue = adjust(floor(adjust(intervalValue / interval)) * interval, interval);
    }
    return intervalValue;
  },

  translate(
    this: IntervalTranslator,
    bp: ThemeValue,
    direction?: number,
    skipRound?: boolean,
    interval?: ThemeValue,
  ): number | null {
    const specialValue = this.translateSpecialCase(bp);

    if (isDefined(specialValue)) {
      return Math.round(specialValue);
    }
    const actualInterval = interval || this._options.interval;

    // TODO B253861
    if (!this.isValid(bp, actualInterval)) {
      return null;
    }

    return this.to(bp, direction, skipRound, actualInterval);
  },

  getInterval(this: IntervalTranslator): number {
    return Math.round(
      this._canvasOptions.ratioOfCanvasRange
        * (this._businessRange.interval
          || Math.abs(this._canvasOptions.rangeMax - this._canvasOptions.rangeMin)),
    );
  },

  zoom(): void { },

  getMinScale(): void { },

  getScale(): void { },

  _parse(this: IntervalTranslator, value: ThemeValue): number | Date {
    return this._businessRange.dataType === 'datetime' ? new Date(value) : Number(value);
  },

  fromValue(this: IntervalTranslator, value: ThemeValue): number | Date {
    return this._parse(value);
  },

  toValue(this: IntervalTranslator, value: ThemeValue): number | Date {
    return this._parse(value);
  },

  isValid(this: IntervalTranslator, value: ThemeValue, interval?: ThemeValue): boolean {
    const co = this._canvasOptions;
    let { rangeMin } = co;
    let { rangeMax } = co;

    const actualInterval = interval || this._options.interval;
    if (value === null || isNaN(value)) {
      return false;
    }

    const checkedValue = this._businessRange.dataType === 'datetime' && isNumber(value) ? new Date(value) : value;

    if (actualInterval !== this._options.interval) {
      rangeMin = this._intervalize(rangeMin, actualInterval);
      rangeMax = this._intervalize(rangeMax, actualInterval);
    }

    if (
      checkedValue.valueOf() < rangeMin
      || checkedValue.valueOf() >= dateUtils.addInterval(rangeMax, actualInterval)
    ) {
      return false;
    }

    return true;
  },

  to(
    this: IntervalTranslator,
    bp: ThemeValue,
    direction?: number,
    skipRound?: boolean,
    interval?: ThemeValue,
  ): number {
    const actualInterval = interval || this._options.interval;
    const v1 = this._intervalize(bp, actualInterval);
    const v2 = dateUtils.addInterval(v1, actualInterval);
    let res = this._to(v1, skipRound);
    const p2 = this._to(v2, skipRound);

    if (!direction) {
      res = floor((res + p2) / 2);
    } else if (direction > 0) {
      res = p2;
    }
    return res;
  },

  _to(this: IntervalTranslator, value: ThemeValue, skipRound?: boolean): number {
    const co = this._canvasOptions;
    const rMin = co.rangeMinVisible;
    const rMax = co.rangeMaxVisible;
    let offset = value - rMin;

    if (value < rMin) {
      offset = 0;
    } else if (value > rMax) {
      offset = Number(dateUtils.addInterval(rMax, this._options.interval)) - rMin;
    }

    const projectedValue = this._calculateProjection(
      offset * this._canvasOptions.ratioOfCanvasRange,
    );

    return this._conversionValue(projectedValue, skipRound);
  },

  from(this: IntervalTranslator, position: number, direction?: ThemeValue): ThemeValue {
    const origInterval = this._options.interval;
    let interval = origInterval;
    const co = this._canvasOptions;
    const rMin = co.rangeMinVisible;
    const rMax = co.rangeMaxVisible;
    let value;

    if (this._businessRange.dataType === 'datetime') {
      interval = dateUtils.dateToMilliseconds(origInterval);
    }

    value = this._calculateUnProjection(
      (position - this._canvasOptions.startPoint) / this._canvasOptions.ratioOfCanvasRange,
    );
    value = this._intervalize(
      dateUtils.addInterval(value, interval / 2, direction > 0),
      origInterval,
    );

    if (value < rMin) {
      value = rMin;
    } else if (value > rMax) {
      value = rMax;
    }

    return value;
  },

  _add(): number {
    return NaN;
  },

  isValueProlonged: true,
};
