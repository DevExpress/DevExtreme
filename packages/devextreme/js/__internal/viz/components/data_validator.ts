/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable func-names */

import type { Properties as ChartProperties } from '@js/viz/chart';
import type { PieChartSeries } from '@js/viz/pie_chart';
import { extend } from '@ts/core/utils/extend';
import {
  isDate as _isDate,
  isDefined as _isDefined,
  isFunction as _isFunction,
  isNumeric as _isNumber,
  isObject as _isObject,
  isString as _isString,
} from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import { getParser as _getParser } from '@ts/viz/components/parse_utils';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import { enumParser } from '@ts/viz/core/utils';
import type { WidgetSeries } from '@ts/viz/series/base_series';

type DataItem = Record<string, ThemeValue>;

type DataType = string | null | undefined;

type UnitParser = (unit: ThemeValue, field?: string) => ThemeValue;

type FieldParser = [field: string, parser: UnitParser];

type DataSorter = (data: DataItem[], argumentField: string) => DataItem[];

type DataComparer = (a: DataItem, b: DataItem) => number;

type DataPrepareSettings = NonNullable<ChartProperties['dataPrepareSettings']> & {
  _skipArgumentSorting?: boolean;
};

interface ValueGroup {
  series: WidgetSeries[];
  valueAxis?: AxisInstance;
  valueOptions?: ThemeValue;
  valueType?: DataType;
  valueAxisType?: DataType;
}

export interface GroupsData {
  groups: ValueGroup[];
  argumentAxes?: AxisInstance[];
  argumentOptions?: ThemeValue;
  argumentType?: DataType;
  argumentAxisType?: DataType;
  categories?: ThemeValue[];
}

export interface SeriesDataTypes {
  argumentAxisType?: DataType;
  valueAxisType?: DataType;
  argumentType?: DataType;
  valueType?: DataType;
  showZero?: boolean;
}

const STRING = 'string';
const NUMERIC = 'numeric';
const DATETIME = 'datetime';
const DISCRETE = 'discrete';
const SEMIDISCRETE = 'semidiscrete';
const CONTINUOUS = 'continuous';
const LOGARITHMIC = 'logarithmic';
const VALUE_TYPE = 'valueType';
const ARGUMENT_TYPE = 'argumentType';
const axisTypeParser = enumParser([STRING, NUMERIC, DATETIME]);

function groupingValues(
  data: DataItem[],
  others: DataItem,
  valueField: string,
  index: number | undefined,
): void {
  if (index !== undefined && index >= 0) {
    data.slice(index).forEach((cell) => {
      if (_isDefined(cell[valueField])) {
        others[valueField] += cell[valueField];
        cell[valueField] = undefined;
      }
    });
  }
}

function processGroups(groups: ValueGroup[]): void {
  groups.forEach((group) => {
    group.valueType = null;
    group.valueAxisType = null;
    group.series.forEach((series) => {
      series.updateDataType({});
    });
    if (group.valueAxis) {
      group.valueAxis.resetTypes(VALUE_TYPE);
    }
  });
}

function sortValues<T>(data: T[], asc: boolean, selector: (item: T) => ThemeValue): T[] {
  const func = asc
    ? function (a: number, b: number): number {
      return a - b;
    }
    : function (a: number, b: number): number {
      return b - a;
    };
  data.sort((a, b) => {
    const valA = selector(a);
    const valB = selector(b);
    const aa = _isDefined(valA) ? 1 : 0;
    const bb = _isDefined(valB) ? 1 : 0;
    return aa && bb ? func(valA, valB) : func(aa, bb);
  });
  return data;
}

function resetArgumentAxes(axes?: AxisInstance[]): void {
  if (axes) {
    axes.forEach((axis) => {
      axis.resetTypes(ARGUMENT_TYPE);
    });
  }
}

function parseCategories(categories: ThemeValue[], parser: UnitParser): ThemeValue[] {
  const newArray: ThemeValue[] = [];

  categories.forEach((category) => {
    const parsedCategory = parser(category);
    if (parsedCategory !== undefined) {
      newArray.push(parsedCategory);
    }
  });
  return newArray;
}

function parseAxisCategories(groupsData: GroupsData, parsers: UnitParser[]): void {
  const argumentCategories = groupsData.argumentOptions && groupsData.argumentOptions.categories;

  groupsData.groups.forEach((valueGroup, i) => {
    const categories = valueGroup.valueOptions && valueGroup.valueOptions.categories;
    if (categories) {
      valueGroup.valueOptions.categories = parseCategories(categories, parsers[i + 1]);
    }
  });

  if (argumentCategories) {
    groupsData.argumentOptions.categories = parseCategories(argumentCategories, parsers[0]);
  }
}

function eigen<T>(x: T): T {
  return x;
}

function getType(unit: unknown, type: DataType): DataType {
  let result = type;
  if (type === STRING || _isString(unit)) {
    result = STRING;
  } else if (type === DATETIME || _isDate(unit)) {
    result = DATETIME;
  } else if (_isNumber(unit)) {
    result = NUMERIC;
  }
  return result;
}

function correctAxisType(
  type: DataType,
  axisType: DataType,
  hasCategories: boolean,
  incidentOccurred: IncidentOccurred,
): 'logarithmic' | 'discrete' | 'semidiscrete' | 'continuous' {
  if (
    type === STRING
    && (axisType === CONTINUOUS || axisType === LOGARITHMIC || axisType === SEMIDISCRETE)
  ) {
    incidentOccurred('E2002');
  }
  if (axisType === LOGARITHMIC) {
    return LOGARITHMIC;
  }
  if (hasCategories || axisType === DISCRETE || type === STRING) {
    return DISCRETE;
  }
  return axisType === SEMIDISCRETE ? SEMIDISCRETE : CONTINUOUS;
}

// Do we really need this one if all it is only for logarithmic case?
function validUnit(
  unit: unknown,
  field: string | undefined,
  incidentOccurred: IncidentOccurred,
): void {
  if (unit) {
    incidentOccurred(!_isNumber(unit) && !_isDate(unit) && !_isString(unit) ? 'E2003' : 'E2004', [field]);
  }
}

function createParserUnit(
  type: DataType,
  axisType: DataType,
  incidentOccurred: IncidentOccurred,
): UnitParser {
  const parser = type ? _getParser(type) : eigen;
  const filterInfinity = axisType !== DISCRETE
    ? function (x: ThemeValue): ThemeValue {
      return isFinite(x) || x === undefined ? x : null;
    }
    : eigen;

  return function (unit: ThemeValue, field?: string): ThemeValue {
    const parseUnit = filterInfinity(parser(unit));

    if (parseUnit === undefined) {
      validUnit(unit, field, incidentOccurred);
    }
    return parseUnit;
  };
}

function prepareParsers(groupsData: GroupsData, incidentOccurred: IncidentOccurred): FieldParser[] {
  const argumentParser = createParserUnit(
    groupsData.argumentType,
    groupsData.argumentAxisType,
    incidentOccurred,
  );
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let sizeParser: UnitParser;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let valueParser: UnitParser;
  const categoryParsers = [argumentParser];
  const cache: Record<string, UnitParser> = {};
  const list: FieldParser[] = [];

  groupsData.groups.forEach((group, groupIndex) => {
    group.series.forEach((series) => {
      valueParser = createParserUnit(group.valueType, group.valueAxisType, incidentOccurred);
      sizeParser = createParserUnit(NUMERIC, CONTINUOUS, incidentOccurred);

      cache[series.getArgumentField()] = argumentParser;
      series.getValueFields().forEach((field: string) => {
        categoryParsers[groupIndex + 1] = valueParser;
        cache[field] = valueParser;
      });

      if (series.getSizeField()) {
        cache[series.getSizeField()] = sizeParser;
      }
    });
  });
  for (const field of Object.keys(cache)) {
    list.push([field, cache[field]]);
  }

  if (list.length) {
    parseAxisCategories(groupsData, categoryParsers);
  }

  return list;
}

function getParsedCell(cell: DataItem, parsers: FieldParser[]): DataItem {
  const ii = parsers.length;
  const obj: DataItem = extend({}, cell);
  for (let i = 0; i < ii; i += 1) {
    const [field, parseField] = parsers[i];
    obj[field] = parseField(cell[field], field);
  }
  return obj;
}

function parse(data: DataItem[], parsers: FieldParser[]): DataItem[] {
  const parsedData: DataItem[] = [];
  const ii = data.length;
  parsedData.length = ii;
  for (let i = 0; i < ii; i += 1) {
    parsedData[i] = getParsedCell(data[i], parsers);
  }
  return parsedData;
}

function findIndexByThreshold(
  data: DataItem[],
  valueField: string,
  threshold: number | undefined,
): number {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let i: number;
  const ii = data.length;
  for (i = 0; i < ii; i += 1) {
    const value = data[i][valueField];
    if (_isDefined(value) && threshold !== undefined && threshold > value) {
      break;
    }
  }
  return i;
}

function groupMinSlices(
  originalData: DataItem[],
  argumentField: string,
  valueField: string,
  smallValuesGrouping: PieChartSeries['smallValuesGrouping'],
): void {
  const groupingOptions = smallValuesGrouping || {};

  const { mode } = groupingOptions;
  const others: DataItem = {};

  if (!mode || mode === 'none') { return; }
  others[argumentField] = String(groupingOptions.groupName || 'others');
  others[valueField] = 0;

  const data = sortValues(originalData.slice(), false, (a): ThemeValue => a[valueField]);

  groupingValues(data, others, valueField, mode === 'smallValueThreshold' ? findIndexByThreshold(data, valueField, groupingOptions.threshold) : groupingOptions.topCount);

  if (others[valueField]) {
    originalData.push(others);
  }
}

function groupPieData(data: DataItem[], groupsData: GroupsData): void {
  const firstSeries = groupsData.groups[0] && groupsData.groups[0].series[0];
  const isPie = firstSeries && (firstSeries.type === 'pie' || firstSeries.type === 'doughnut' || firstSeries.type === 'donut');

  if (!isPie) { return; }

  groupsData.groups.forEach((group) => {
    group.series.forEach((series) => {
      groupMinSlices(
        data,
        series.getArgumentField(),
        series.getValueFields()[0],
        series.getOptions().smallValuesGrouping,
      );
    });
  });
}

function addUniqueItemToCollection(
  item: string,
  collection: string[],
  itemsHash: Record<string, boolean>,
): void {
  if (!itemsHash[item]) {
    collection.push(item);
    itemsHash[item] = true;
  }
}

function getUniqueArgumentFields(groupsData: GroupsData): string[] {
  const uniqueArgumentFields: string[] = [];
  const hash: Record<string, boolean> = {};

  groupsData.groups.forEach((group) => {
    group.series.forEach((series) => {
      addUniqueItemToCollection(series.getArgumentField(), uniqueArgumentFields, hash);
    });
  });

  return uniqueArgumentFields;
}

function sort(a: ThemeValue, b: ThemeValue): number {
  const result = a - b;

  if (isNaN(result)) {
    if (!_isDefined(a)) {
      return 1;
    }
    if (!_isDefined(b)) {
      return -1;
    }
    return 0;
  }

  return result;
}

function sortByArgument(data: DataItem[], argumentField: string): DataItem[] {
  return data.slice().sort((a, b) => sort(a[argumentField], b[argumentField]));
}

function sortByCallback(data: DataItem[], callback: DataComparer): DataItem[] {
  return data.slice().sort(callback);
}

function checkValueTypeOfGroup(group: ValueGroup, cell: DataItem): DataType {
  group.series.forEach((series) => {
    series.getValueFields().forEach((field: string) => {
      group.valueType = getType(cell[field], group.valueType);
    });
  });

  return group.valueType;
}

function getSortByCategories(categories: ThemeValue[]): DataSorter {
  const hash: Record<PropertyKey, number> = {};

  categories.forEach((value, i) => {
    hash[value] = i;
  });

  return function (data: DataItem[], argumentField: string): DataItem[] {
    return sortValues(data.slice(), true, (a) => hash[a[argumentField]]);
  };
}

function sortData(
  data: DataItem[],
  groupsData: GroupsData,
  options: DataPrepareSettings,
  uniqueArgumentFields: string[],
): Record<string, DataItem[]> {
  let sortedData = data;
  const dataByArguments: Record<string, DataItem[]> = {};
  const isDiscrete = groupsData.argumentAxisType === DISCRETE;
  const userCategories = isDiscrete
    && groupsData.argumentOptions
    && groupsData.argumentOptions.categories;
  let sortFunction: DataSorter = function (unsortedData) { return unsortedData; };
  const sortingMethodOption = options.sortingMethod;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let reSortCategories: boolean | undefined;

  if (!userCategories && _isFunction(sortingMethodOption)) {
    sortedData = sortByCallback(sortedData, sortingMethodOption);
  }
  if (isDiscrete) {
    groupsData.categories = getCategories(sortedData, uniqueArgumentFields, userCategories);
  }

  if (
    userCategories
    || (!_isFunction(sortingMethodOption)
      && groupsData.argumentType === STRING
      && !options._skipArgumentSorting)
  ) {
    sortFunction = getSortByCategories(groupsData.categories as ThemeValue[]);
  } else if (sortingMethodOption === true && groupsData.argumentType !== STRING) {
    sortFunction = sortByArgument;
    reSortCategories = isDiscrete;
  }

  uniqueArgumentFields.forEach((field) => {
    dataByArguments[field] = sortFunction(sortedData, field);
  });

  if (reSortCategories) {
    groupsData.categories = (groupsData.categories as ThemeValue[]).sort(sort);
  }

  return dataByArguments;
}

function getCategories(
  data: DataItem[],
  uniqueArgumentFields: string[],
  userCategories: ThemeValue[] | false | undefined,
): ThemeValue[] {
  const categories: ThemeValue[] = userCategories ? userCategories.slice() : [];
  const existingValues = new Set(categories.map((item): ThemeValue => item.valueOf()));

  uniqueArgumentFields.forEach((field) => {
    data.forEach((item) => {
      const dataItem = item[field];
      if (!_isDefined(dataItem)) {
        return;
      }

      const dataItemValue = dataItem.valueOf();
      if (!existingValues.has(dataItemValue)) {
        categories.push(dataItem);
        existingValues.add(dataItemValue);
      }
    });
  });

  return categories;
}

function checkArgumentTypeOfGroup(
  series: WidgetSeries[],
  cell: DataItem,
  groupsData: GroupsData,
): DataType {
  series.forEach((currentSeries) => {
    groupsData.argumentType = getType(
      cell[currentSeries.getArgumentField()],
      groupsData.argumentType,
    );
  });
  return groupsData.argumentType;
}

function checkType(
  data: DataItem[],
  groupsData: GroupsData,
  checkTypeForAllData: boolean | undefined,
): void {
  const groupsWithUndefinedValueType: ValueGroup[] = [];
  const groupsWithUndefinedArgumentType: ValueGroup[] = [];
  const argumentTypeGroup = groupsData.argumentOptions
    && axisTypeParser(groupsData.argumentOptions.argumentType);
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let groupsIndexes: number[];

  groupsData.groups.forEach((group) => {
    if (!group.series.length) {
      return;
    }
    const valueTypeGroup = group.valueOptions && axisTypeParser(group.valueOptions.valueType);

    group.valueType = valueTypeGroup;
    groupsData.argumentType = argumentTypeGroup;
    if (!valueTypeGroup) {
      groupsWithUndefinedValueType.push(group);
    }
    if (!argumentTypeGroup) {
      groupsWithUndefinedArgumentType.push(group);
    }
  });

  if (groupsWithUndefinedValueType.length || groupsWithUndefinedArgumentType.length) {
    groupsIndexes = groupsWithUndefinedValueType.map((_, index) => index);
    data.some((cell) => {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
      let defineArg: DataType;

      groupsWithUndefinedValueType.forEach((group, groupIndex) => {
        if (checkValueTypeOfGroup(group, cell) && groupsIndexes.includes(groupIndex)) {
          groupsIndexes.splice(groupIndex, 1);
        }
      });

      if (!defineArg) {
        groupsWithUndefinedArgumentType.forEach((group) => {
          defineArg = checkArgumentTypeOfGroup(group.series, cell, groupsData);
        });
      }

      if (!checkTypeForAllData && defineArg && groupsIndexes.length === 0) {
        return true;
      }

      return undefined;
    });
  }
}

function checkAxisType(groupsData: GroupsData, incidentOccurred: IncidentOccurred): void {
  const argumentOptions = groupsData.argumentOptions || {};
  const userArgumentCategories = (argumentOptions && argumentOptions.categories) || [];
  const argumentAxisType = correctAxisType(
    groupsData.argumentType,
    argumentOptions.type,
    !!userArgumentCategories.length,
    incidentOccurred,
  );

  groupsData.groups.forEach((group) => {
    const valueOptions = group.valueOptions || {};
    const valueCategories = valueOptions.categories || [];
    const valueAxisType = correctAxisType(
      group.valueType,
      valueOptions.type,
      !!valueCategories.length,
      incidentOccurred,
    );

    group.series.forEach((series) => {
      const optionsSeries: SeriesDataTypes = {};
      optionsSeries.argumentAxisType = argumentAxisType;
      optionsSeries.valueAxisType = valueAxisType;
      groupsData.argumentAxisType = groupsData.argumentAxisType || optionsSeries.argumentAxisType;
      group.valueAxisType = group.valueAxisType || optionsSeries.valueAxisType;
      optionsSeries.argumentType = groupsData.argumentType;
      optionsSeries.valueType = group.valueType;
      optionsSeries.showZero = valueOptions.showZero;
      series.updateDataType(optionsSeries);
    });

    group.valueAxisType = group.valueAxisType || valueAxisType;
    if (group.valueAxis) {
      group.valueAxis.setTypes(group.valueAxisType, group.valueType, VALUE_TYPE);
      group.valueAxis.validate();
    }
  });

  groupsData.argumentAxisType = groupsData.argumentAxisType || argumentAxisType;
  if (groupsData.argumentAxes) {
    groupsData.argumentAxes.forEach((axis) => {
      axis.setTypes(groupsData.argumentAxisType, groupsData.argumentType, ARGUMENT_TYPE);
      axis.validate();
    });
  }
}

function verifyData(source: ThemeValue, incidentOccurred: IncidentOccurred): DataItem[] {
  const data: DataItem[] = [];
  const sourceIsDefined = _isDefined(source);
  let hasError = sourceIsDefined && !Array.isArray(source);
  if (sourceIsDefined && !hasError) {
    for (let i = 0, ii = source.length, k = 0; i < ii; i += 1) {
      const item = source[i];
      if (_isObject(item)) {
        data[k] = item;
        k += 1;
      } else if (item) { // TODO: And what about `null`, `undefined` and `0`?
        hasError = true;
      }
    }
  }
  if (hasError) {
    incidentOccurred('E2001');
  }
  return data;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let validateData = function (
  data: ThemeValue,
  groupsData: GroupsData,
  incidentOccurred: IncidentOccurred,
  options: DataPrepareSettings,
): Record<string, DataItem[]> {
  let validData = data;
  validData = verifyData(validData, incidentOccurred);

  groupsData.argumentType = null;
  groupsData.argumentAxisType = null;

  processGroups(groupsData.groups);
  resetArgumentAxes(groupsData.argumentAxes);

  checkType(validData, groupsData, options.checkTypeForAllData);
  checkAxisType(groupsData, incidentOccurred);

  if (options.convertToAxisDataType) {
    validData = parse(validData, prepareParsers(groupsData, incidentOccurred));
  }
  groupPieData(validData, groupsData);

  const dataByArgumentFields = sortData(
    validData,
    groupsData,
    options,
    getUniqueArgumentFields(groupsData),
  );

  return dataByArgumentFields;
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_validateData(value: typeof validateData): void {
  validateData = value;
}
/// #ENDDEBUG
