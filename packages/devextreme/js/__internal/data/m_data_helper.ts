import { DataSource } from '@js/common/data/data_source/data_source';
import { normalizeDataSourceOptions } from '@js/common/data/data_source/utils';
import type { DeferredObj } from '@js/core/utils/deferred';
import { extend } from '@js/core/utils/extend';
import type { DataHelperMixinMembers } from '@ts/data/types';
import DataController from '@ts/ui/collection/data_controller';

const DATA_SOURCE_OPTIONS_METHOD = '_dataSourceOptions';
const DATA_SOURCE_CHANGED_METHOD = '_dataSourceChangedHandler';
const DATA_SOURCE_LOAD_ERROR_METHOD = '_dataSourceLoadErrorHandler';
const DATA_SOURCE_LOADING_CHANGED_METHOD = '_dataSourceLoadingChangedHandler';
const DATA_SOURCE_FROM_URL_LOAD_MODE_METHOD = '_dataSourceFromUrlLoadMode';
const SPECIFIC_DATA_SOURCE_OPTION = '_getSpecificDataSourceOption';
const NORMALIZE_DATA_SOURCE = '_normalizeDataSource';

interface DataHelperHooks {
  _dataSourceOptions: () => object;
  _dataSourceChangedHandler: (items: unknown[], e?: unknown) => void;
  _dataSourceLoadErrorHandler: (error: unknown) => void;
  _dataSourceLoadingChangedHandler: (isLoading: boolean) => void;
  _dataSourceFromUrlLoadMode: () => string;
  _normalizeDataSource: (dataSource: DataSource) => DataSource;
}

interface DataHelperHostBase extends DataHelperMixinMembers, Partial<DataHelperHooks> {
  _ready?: (isReady: boolean) => void;
  _dataSourceType?: () => typeof DataSource;
}

interface DataHelperOption {
  (name: 'dataSource'): unknown;
  (name: '_dataController'): DataController | null | undefined;
}

interface ComponentDataHelperHost extends DataHelperHostBase {
  option: DataHelperOption;
  on: (eventName: 'disposing', eventHandler: () => void) => unknown;
}

interface SpecificOptionDataHelperHost extends DataHelperHostBase {
  option?: DataHelperOption;
  _getSpecificDataSourceOption: () => unknown;
}

type DataHelperHost = ComponentDataHelperHost | SpecificOptionDataHelperHost;

type DataHelperHostWithSource = DataHelperHost & Required<Pick<DataHelperMixinMembers, '_dataSource'>>;

type DataHelperHostWithHook<TName extends keyof DataHelperHooks> = DataHelperHostWithSource
  & Pick<DataHelperHooks, TName>;

const hasHook = <TName extends keyof DataHelperHooks>(
  host: DataHelperHost,
  name: TName,
): host is DataHelperHost & Pick<DataHelperHooks, TName> => name in host;

export const DataHelperMixin = {
  postCtor(this: ComponentDataHelperHost): void {
    this.on('disposing', () => {
      this._disposeDataSource();
    });
  },

  _refreshDataSource(this: DataHelperHost): void {
    this._initDataSource();
    this._loadDataSource();
  },

  _initDataSource(this: DataHelperHost): void {
    let dataSourceOptions = SPECIFIC_DATA_SOURCE_OPTION in this
      ? this[SPECIFIC_DATA_SOURCE_OPTION]()
      : this.option('dataSource');

    this._disposeDataSource();

    if (dataSourceOptions) {
      if (dataSourceOptions instanceof DataSource) {
        this._isSharedDataSource = true;
        this._dataSource = dataSourceOptions;
      } else {
        const widgetDataSourceOptions = hasHook(this, DATA_SOURCE_OPTIONS_METHOD)
          ? this[DATA_SOURCE_OPTIONS_METHOD]()
          : {};

        const dataSourceType = this._dataSourceType ? this._dataSourceType() : DataSource;

        dataSourceOptions = normalizeDataSourceOptions(dataSourceOptions, {
          fromUrlLoadMode: hasHook(this, DATA_SOURCE_FROM_URL_LOAD_MODE_METHOD)
            && this[DATA_SOURCE_FROM_URL_LOAD_MODE_METHOD](),
        });

        // eslint-disable-next-line new-cap
        this._dataSource = new dataSourceType(
          extend(true, {}, widgetDataSourceOptions, dataSourceOptions),
        );
      }

      if (hasHook(this, NORMALIZE_DATA_SOURCE)) {
        this._dataSource = this[NORMALIZE_DATA_SOURCE](this._dataSource);
      }

      this._addDataSourceHandlers();
      this._initDataController();
    }
  },

  _initDataController(this: DataHelperHost): void {
    const dataController = this.option?.('_dataController');
    const dataSource = this._dataSource;

    if (dataController) {
      this._dataController = dataController;
    } else {
      this._dataController = new DataController(dataSource);
    }
  },

  _addDataSourceHandlers(this: DataHelperHost): void {
    if (DATA_SOURCE_CHANGED_METHOD in this) {
      this._addDataSourceChangeHandler();
    }

    if (DATA_SOURCE_LOAD_ERROR_METHOD in this) {
      this._addDataSourceLoadErrorHandler();
    }

    if (DATA_SOURCE_LOADING_CHANGED_METHOD in this) {
      this._addDataSourceLoadingChangedHandler();
    }

    this._addReadyWatcher();
  },

  _addReadyWatcher(this: DataHelperHostWithSource): void {
    this.readyWatcher = (isLoading: boolean): void => {
      if (this._ready) {
        this._ready(!isLoading);
      }
    };
    this._dataSource.on('loadingChanged', this.readyWatcher);
  },

  _addDataSourceChangeHandler(
    this: DataHelperHostWithHook<typeof DATA_SOURCE_CHANGED_METHOD>,
  ): void {
    const dataSource = this._dataSource;
    this._proxiedDataSourceChangedHandler = (e?: unknown): void => {
      this[DATA_SOURCE_CHANGED_METHOD](dataSource.items(), e);
    };
    dataSource.on('changed', this._proxiedDataSourceChangedHandler);
  },

  _addDataSourceLoadErrorHandler(
    this: DataHelperHostWithHook<typeof DATA_SOURCE_LOAD_ERROR_METHOD>,
  ): void {
    this._proxiedDataSourceLoadErrorHandler = this[DATA_SOURCE_LOAD_ERROR_METHOD].bind(this);
    this._dataSource.on('loadError', this._proxiedDataSourceLoadErrorHandler);
  },

  _addDataSourceLoadingChangedHandler(
    this: DataHelperHostWithHook<typeof DATA_SOURCE_LOADING_CHANGED_METHOD>,
  ): void {
    this._proxiedDataSourceLoadingChangedHandler = this[DATA_SOURCE_LOADING_CHANGED_METHOD]
      .bind(this);
    this._dataSource.on('loadingChanged', this._proxiedDataSourceLoadingChangedHandler);
  },

  _loadDataSource(this: DataHelperHost): void {
    const dataSource = this._dataSource;
    if (dataSource) {
      if (dataSource.isLoaded()) {
        if (this._proxiedDataSourceChangedHandler) {
          this._proxiedDataSourceChangedHandler();
        }
      } else {
        dataSource.load();
      }
    }
  },

  _loadSingle(this: DataHelperHostWithSource, key: unknown, value: unknown): DeferredObj<unknown> {
    const loadKey = key === 'this' ? this._dataSource.key() || 'this' : key;
    return this._dataSource.loadSingle(loadKey, value);
  },

  _isLastPage(this: DataHelperHost): boolean {
    return !this._dataSource || this._dataSource.isLastPage() || !this._dataSource._pageSize;
  },

  _isDataSourceLoading(this: DataHelperHost): boolean | undefined {
    return this._dataSource?.isLoading();
  },

  _disposeDataSource(this: DataHelperHost): void {
    if (this._dataSource) {
      if (this._isSharedDataSource) {
        delete this._isSharedDataSource;

        if (this._proxiedDataSourceChangedHandler) {
          this._dataSource.off('changed', this._proxiedDataSourceChangedHandler);
        }
        if (this._proxiedDataSourceLoadErrorHandler) {
          this._dataSource.off('loadError', this._proxiedDataSourceLoadErrorHandler);
        }
        if (this._proxiedDataSourceLoadingChangedHandler) {
          this._dataSource.off('loadingChanged', this._proxiedDataSourceLoadingChangedHandler);
        }

        if (this._dataSource._eventsStrategy) {
          this._dataSource._eventsStrategy.off('loadingChanged', this.readyWatcher);
        }
      } else {
        this._dataSource.dispose();
      }

      delete this._dataSource;

      delete this._proxiedDataSourceChangedHandler;
      delete this._proxiedDataSourceLoadErrorHandler;
      delete this._proxiedDataSourceLoadingChangedHandler;
    }
  },

  getDataSource(this: DataHelperHost): DataSource | null {
    return this._dataSource ?? null;
  },
};

export default DataHelperMixin;
