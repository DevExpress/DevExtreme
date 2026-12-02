/* eslint-disable @typescript-eslint/no-this-alias */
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
    const that = this;
    const specialValue = that.translateSpecialCase(bp);

    if (isDefined(specialValue)) {
      return Math.round(specialValue);
    }
    const actualInterval = interval || that._options.interval;

    // TODO B253861
    if (!that.isValid(bp, actualInterval)) {
      return null;
    }

    return that.to(bp, direction, skipRound, actualInterval);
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
    const that = this;
    const co = that._canvasOptions;
    let { rangeMin } = co;
    let { rangeMax } = co;

    const actualInterval = interval || that._options.interval;
    if (value === null || isNaN(value)) {
      return false;
    }

    const checkedValue = that._businessRange.dataType === 'datetime' && isNumber(value) ? new Date(value) : value;

    if (actualInterval !== that._options.interval) {
      rangeMin = that._intervalize(rangeMin, actualInterval);
      rangeMax = that._intervalize(rangeMax, actualInterval);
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
    const that = this;

    const actualInterval = interval || that._options.interval;
    const v1 = that._intervalize(bp, actualInterval);
    const v2 = dateUtils.addInterval(v1, actualInterval);
    let res = that._to(v1, skipRound);
    const p2 = that._to(v2, skipRound);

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
    const that = this;
    const origInterval = that._options.interval;
    let interval = origInterval;
    const co = that._canvasOptions;
    const rMin = co.rangeMinVisible;
    const rMax = co.rangeMaxVisible;
    let value;

    if (that._businessRange.dataType === 'datetime') {
      interval = dateUtils.dateToMilliseconds(origInterval);
    }

    value = that._calculateUnProjection(
      (position - that._canvasOptions.startPoint) / that._canvasOptions.ratioOfCanvasRange,
    );
    value = that._intervalize(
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
