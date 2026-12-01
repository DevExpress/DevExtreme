import type { ArrayStore as BaseArrayStore } from '@js/common/data';
import type { DeferredObj } from '@js/core/utils/deferred';
import type { StoreChange } from '@js/data/store';
import type { DataSource } from '@ts/data/data_source/data_source';
import type DataController from '@ts/ui/collection/data_controller';

export interface ArrayStore extends BaseArrayStore {
  _array: unknown[];
}

export interface BeforePushEvent {
  changes: StoreChange[];
}

type BeforePushHandler = (e: { changes: StoreChange[] }) => void;

declare module '@js/data/store' {
  interface Store {
    /* eslint-disable @typescript-eslint/method-signature-style */
    // AbstractStore fires `beforePush`, which the public StoreEventName union omits.
    on(eventName: 'beforePush', eventHandler: BeforePushHandler): this;
    off(eventName: 'beforePush', eventHandler: BeforePushHandler): this;
    /* eslint-enable @typescript-eslint/method-signature-style */
  }
}

/* eslint-disable @typescript-eslint/method-signature-style -- overridden as methods */
export interface DataHelperMixinMembers<TDataSource = DataSource> {
  _dataSource?: TDataSource;
  _isSharedDataSource?: boolean;
  _dataController: DataController;
  readyWatcher?: (isLoading: boolean) => void;
  _proxiedDataSourceChangedHandler?: (e?: unknown) => void;
  _proxiedDataSourceLoadErrorHandler?: (error: unknown) => void;
  _proxiedDataSourceLoadingChangedHandler?: (isLoading: boolean) => void;
  _refreshDataSource(): void;
  _initDataSource(): void;
  _initDataController(): void;
  _addDataSourceHandlers(): void;
  _addReadyWatcher(): void;
  _addDataSourceChangeHandler(): void;
  _addDataSourceLoadErrorHandler(): void;
  _addDataSourceLoadingChangedHandler(): void;
  _loadDataSource(): void;
  _loadSingle(key: unknown, value: unknown): DeferredObj<unknown>;
  _isLastPage(): boolean;
  _isDataSourceLoading(): boolean | undefined;
  _disposeDataSource(): void;
  getDataSource(): TDataSource | null;
}
/* eslint-enable @typescript-eslint/method-signature-style */
