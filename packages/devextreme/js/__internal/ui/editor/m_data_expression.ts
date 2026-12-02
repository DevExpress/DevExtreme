import ArrayStore from '@js/common/data/array_store';
import DataSource from '@js/common/data/data_source';
import { ensureDefined, noop } from '@js/core/utils/common';
import { Deferred } from '@js/core/utils/deferred';
import { extend } from '@js/core/utils/extend';
import {
  isDefined, isFunction, isObject as isObjectType, isString,
} from '@js/core/utils/type';
import variableWrapper from '@js/core/utils/variable_wrapper';
import type { DataExpressionMixinOptions } from '@js/ui/editor/ui.data_expression';
import {
  compileGetter,
  toComparable,
} from '@ts/core/utils/data';
import DataHelperMixin from '@ts/data/m_data_helper';
import type { DataExpressionMixinMembers } from '@ts/ui/editor/types';

interface DataExpressionHost extends DataExpressionMixinMembers<DataSource> {
  option: <TName extends keyof DataExpressionMixinOptions>(
    name: TName,
  ) => DataExpressionMixinOptions[TName];
  _setCollectionWidgetOption: (name: string, value?: unknown) => void;
}

const DataExpressionMixin = extend({}, DataHelperMixin, {

  _dataExpressionDefaultOptions(): DataExpressionMixinOptions {
    return {
      items: [],

      dataSource: null,

      itemTemplate: 'item',

      value: null,

      valueExpr: 'this',

      displayExpr: undefined,
    };
  },

  _initDataExpressions(this: DataExpressionHost): void {
    this._compileValueGetter();
    this._compileDisplayGetter();
    this._initDynamicTemplates();
    this._initDataSource();
    this._itemsToDataSource();
  },

  _itemsToDataSource(this: DataExpressionHost): void {
    if (!this.option('dataSource')) {
      // TODO: try this.option("dataSource", new ...)
      this._dataSource = new DataSource({
        store: new ArrayStore(this.option('items')),
        pageSize: 0,
      });
      this._initDataController();
    }
  },

  _compileDisplayGetter(this: DataExpressionHost): void {
    this._displayGetter = compileGetter(this._displayGetterExpr());
  },

  _displayGetterExpr(this: DataExpressionHost): DataExpressionMixinOptions['displayExpr'] {
    return this.option('displayExpr');
  },

  _compileValueGetter(this: DataExpressionHost): void {
    this._valueGetter = compileGetter(this._valueGetterExpr());
  },

  _valueGetterExpr(
    this: DataExpressionHost,
  ): NonNullable<DataExpressionMixinOptions['valueExpr']> {
    return this.option('valueExpr') || 'this';
  },

  _loadValue(this: DataExpressionHost, value?: unknown): Promise<unknown> {
    const deferred = Deferred();
    const unwrappedValue = this._unwrappedValue(value);

    if (!isDefined(unwrappedValue)) {
      return deferred.reject().promise();
    }

    this._loadSingle(this._valueGetterExpr(), unwrappedValue)
      .done((item) => {
        if (this._isValueEquals(this._valueGetter(item), unwrappedValue)) {
          deferred.resolve(item);
        } else {
          deferred.reject();
        }
      })
      .fail(() => {
        deferred.reject();
      });

    this._loadValueDeferred = deferred;
    return deferred.promise();
  },

  _rejectValueLoading(this: DataExpressionHost): void {
    this._loadValueDeferred?.reject({ shouldSkipCallback: true });
  },

  _getCurrentValue(this: DataExpressionHost): unknown {
    return this.option('value');
  },

  _unwrappedValue(this: DataExpressionHost, value?: unknown): unknown {
    let currentValue = value ?? this._getCurrentValue();

    if (currentValue && this._dataSource && this._valueGetterExpr() === 'this') {
      currentValue = this._getItemKey(currentValue);
    }

    return variableWrapper.unwrap(currentValue);
  },

  _getItemKey(this: DataExpressionHost, value: NonNullable<unknown>): unknown {
    const key = this._dataSource.key();

    if (Array.isArray(key)) {
      const result: Record<string, unknown> = {};
      for (let i = 0, n = key.length; i < n; i += 1) {
        result[key[i]] = value[key[i]];
      }
      return result;
    }

    let itemKey: unknown = value;

    if (key && typeof value === 'object') {
      itemKey = value[key];
    }

    return itemKey;
  },

  _isValueEquals(this: DataExpressionHost, value1: unknown, value2: unknown): boolean {
    const dataSourceKey = this._dataSource?.key();

    let result = this._compareValues(value1, value2);

    if (!result && dataSourceKey && isDefined(value1) && isDefined(value2)) {
      if (Array.isArray(dataSourceKey)) {
        result = this._compareByCompositeKey(value1, value2, dataSourceKey);
      } else {
        result = this._compareByKey(value1, value2, dataSourceKey);
      }
    }

    return result;
  },

  _compareByCompositeKey(value1: unknown, value2: unknown, key: string[]): boolean {
    const isObject = isObjectType;

    if (!isObject(value1) || !isObject(value2)) {
      return false;
    }

    for (let i = 0, n = key.length; i < n; i += 1) {
      if (value1[key[i]] !== value2[key[i]]) {
        return false;
      }
    }

    return true;
  },

  _compareByKey(
    this: DataExpressionHost,
    value1: NonNullable<unknown>,
    value2: NonNullable<unknown>,
    key: string,
  ): boolean {
    const unwrapObservable = variableWrapper.unwrap;
    const valueKey1 = ensureDefined(unwrapObservable(value1[key]), value1);
    const valueKey2 = ensureDefined(unwrapObservable(value2[key]), value2);

    return this._compareValues(valueKey1, valueKey2);
  },

  _compareValues(value1: unknown, value2: unknown): boolean {
    return toComparable(value1, true) === toComparable(value2, true);
  },

  _initDynamicTemplates: noop,

  _setCollectionWidgetItemTemplate(this: DataExpressionHost): void {
    this._initDynamicTemplates();
    this._setCollectionWidgetOption('itemTemplate', this.option('itemTemplate'));
  },

  _getCollectionKeyExpr(
    this: DataExpressionHost,
  ): NonNullable<DataExpressionMixinOptions['valueExpr']> | null {
    const valueExpr = this.option('valueExpr');
    const isValueExprField = (isString(valueExpr) && valueExpr !== 'this') || isFunction(valueExpr);

    return isValueExprField ? valueExpr : null;
  },

  _dataExpressionOptionChanged(
    this: DataExpressionHost,
    args: { name: string },
  ): void {
    // eslint-disable-next-line default-case
    switch (args.name) {
      case 'items':
        this._itemsToDataSource();
        this._setCollectionWidgetOption('items');
        break;
      case 'dataSource':
        this._initDataSource();
        break;
      case 'itemTemplate':
        this._setCollectionWidgetItemTemplate();
        break;
      case 'valueExpr':
        this._compileValueGetter();
        break;
      case 'displayExpr':
        this._compileDisplayGetter();
        this._initDynamicTemplates();
        this._setCollectionWidgetOption('displayExpr');
        break;
    }
  },
});

export default DataExpressionMixin;
