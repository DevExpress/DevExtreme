/* eslint-disable @typescript-eslint/naming-convention */

import { extend } from '@ts/core/utils/extend';
import { isDate, isDefined, isFunction } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { unique } from '@ts/viz/core/utils';

const _isDefined = isDefined;
const _isDate = isDate;
const _isFunction = isFunction;

const minSelector = 'min';
const maxSelector = 'max';
const minVisibleSelector = 'minVisible';
const maxVisibleSelector = 'maxVisible';
const baseSelector = 'base';
const axisTypeSelector = 'axisType';

type ValueComparer = (thisValue: ThemeValue, otherValue: ThemeValue) => boolean;

export interface RangeData {
  [key: string]: ThemeValue;
  min?: ThemeValue;
  max?: ThemeValue;
  minVisible?: ThemeValue;
  maxVisible?: ThemeValue;
  categories?: ThemeValue[];
  axisType?: string | null;
  dataType?: string | null;
  interval?: number;
}

function otherLessThan(thisValue: ThemeValue, otherValue: ThemeValue): boolean {
  return otherValue < thisValue;
}

function otherGreaterThan(thisValue: ThemeValue, otherValue: ThemeValue): boolean {
  return otherValue > thisValue;
}

function compareAndReplace(
  thisValue: ThemeValue,
  otherValue: ThemeValue,
  setValue: (value: ThemeValue) => void,
  compare: ValueComparer,
): void {
  const otherValueDefined = _isDefined(otherValue);

  if (_isDefined(thisValue)) {
    if (otherValueDefined && compare(thisValue, otherValue)) {
      setValue(otherValue);
    }
  } else if (otherValueDefined) {
    setValue(otherValue);
  }
}

// eslint-disable-next-line import/no-mutable-exports -- description seam for tests
export let Range = class Range {
  declare min?: ThemeValue;

  declare max?: ThemeValue;

  declare minVisible?: ThemeValue;

  declare maxVisible?: ThemeValue;

  declare categories?: ThemeValue[];

  declare axisType?: string;

  declare dataType?: string;

  declare base?: number;

  declare invert?: boolean;

  declare interval?: number;

  declare containsConstantLine?: boolean;

  declare isSpacedMargin?: boolean;

  declare allowNegatives?: boolean;

  declare linearThreshold?: number;

  declare breaks?: ThemeValue[];

  declare userBreaks?: ThemeValue[];

  constructor(range?: RangeData) {
    if (range) {
      extend(this, range);
    }
  }

  addRange(otherRange: RangeData): this {
    const { categories } = this;
    const otherCategories = otherRange.categories;
    const isDiscrete = this[axisTypeSelector] === 'discrete';

    const compareAndReplaceByField = (field: string, compare: ValueComparer): void => {
      compareAndReplace(
        this[field],
        otherRange[field],
        (value) => {
          this[field] = value;
        },
        compare,
      );
    };

    const controlValuesByVisibleBounds = (
      valueField: string,
      visibleValueField: string,
      compare: ValueComparer,
    ): void => {
      compareAndReplace(
        this[valueField],
        this[visibleValueField],
        (value) => {
          if (_isDefined(this[valueField])) {
            this[valueField] = value;
          }
        },
        compare,
      );
    };

    const checkField = (field: string): void => {
      this[field] = this[field] || otherRange[field];
    };

    checkField('invert');
    checkField('containsConstantLine');
    checkField(axisTypeSelector);
    checkField('dataType');
    checkField('isSpacedMargin');

    if (this[axisTypeSelector] === 'logarithmic') {
      checkField(baseSelector);
    } else {
      this[baseSelector] = undefined;
    }

    compareAndReplaceByField(minSelector, otherLessThan);
    compareAndReplaceByField(maxSelector, otherGreaterThan);
    if (isDiscrete) {
      checkField(minVisibleSelector);
      checkField(maxVisibleSelector);
    } else {
      compareAndReplaceByField(minVisibleSelector, otherLessThan);
      compareAndReplaceByField(maxVisibleSelector, otherGreaterThan);
    }
    compareAndReplaceByField('interval', otherLessThan);

    if (!isDiscrete) {
      controlValuesByVisibleBounds(minSelector, minVisibleSelector, otherLessThan);
      controlValuesByVisibleBounds(minSelector, maxVisibleSelector, otherLessThan);
      controlValuesByVisibleBounds(maxSelector, maxVisibleSelector, otherGreaterThan);
      controlValuesByVisibleBounds(maxSelector, minVisibleSelector, otherGreaterThan);
    }

    if (categories === undefined) {
      this.categories = otherCategories;
    } else {
      this.categories = otherCategories ? unique(categories.concat(otherCategories)) : categories;
    }

    if (this[axisTypeSelector] === 'logarithmic') {
      checkField('allowNegatives');
      compareAndReplaceByField('linearThreshold', otherLessThan);
    }

    return this;
  }

  isEmpty(): boolean {
    return (
      (!_isDefined(this[minSelector]) || !_isDefined(this[maxSelector]))
      && (!this.categories || this.categories.length === 0)
    );
  }

  correctValueZeroLevel(): this {
    if (_isDate(this[maxSelector]) || _isDate(this[minSelector])) {
      return this;
    }

    const setZeroLevel = (min: string, max: string): void => {
      if (this[min] < 0 && this[max] < 0) {
        this[max] = 0;
      }
      if (this[min] > 0 && this[max] > 0) {
        this[min] = 0;
      }
    };

    setZeroLevel(minSelector, maxSelector);
    setZeroLevel(minVisibleSelector, maxVisibleSelector);
    return this;
  }

  sortCategories(sort?: ThemeValue): void {
    let sortFunction = sort;
    if (sortFunction === false || !this.categories) {
      return;
    }

    if (Array.isArray(sortFunction)) {
      const sortValues = sortFunction.map((item): ThemeValue => item.valueOf());
      const filteredSeriesCategories = this.categories.filter(
        (item) => !sortValues.includes(item.valueOf()),
      );
      this.categories = sortFunction.concat(filteredSeriesCategories);
    } else {
      const notAFunction = !_isFunction(sortFunction);

      if (notAFunction && this.dataType !== 'string') {
        sortFunction = (a, b): number => a.valueOf() - b.valueOf();
      } else if (notAFunction) {
        sortFunction = false;
      }
      if (sortFunction) {
        this.categories.sort(sortFunction);
      }
    }
  }
};

export type RangeInstance = InstanceType<typeof Range>;

/// #DEBUG
export function DEBUG_set_Range(value: typeof Range): void {
  Range = value;
}
/// #ENDDEBUG
