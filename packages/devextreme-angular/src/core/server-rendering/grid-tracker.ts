import type DataSource from 'devextreme/data/data_source';
import { ServerRenderingTracker, type ServerRenderingOptionChange } from './tracker';

const COLUMN_LOOKUP_OPTION = /^columns\[\d+\]\.lookup(\.|$)/;

interface ColumnsChangedEvent {
  changeTypes?: { columns?: boolean };
  optionNames?: { all?: boolean };
}

export class GridServerRenderingTracker extends ServerRenderingTracker {
  private readonly dataController = this.instance.getController?.('data');

  private readonly columnsController = this.instance.getController?.('columns');

  private readonly tracksDataChanges = typeof this.dataController?.changed?.add === 'function';

  private readonly tracksColumnsChanges = typeof this.columnsController?.columnsChanged?.add === 'function';

  private failedDataSource?: DataSource;

  private columnsApplied = false;

  private awaitingDataChange = false;

  private awaitingColumnsChange = false;

  attach(): void {
    if (this.tracksDataChanges) {
      this.dataController.changed.add(this.handleDataChanged);
    }
    if (this.tracksColumnsChanges) {
      this.columnsController.columnsChanged.add(this.handleColumnsChanged);
    }
    super.attach();
  }

  detach(): void {
    if (this.tracksDataChanges) {
      this.dataController.changed.remove(this.handleDataChanged);
    }
    if (this.tracksColumnsChanges) {
      this.columnsController.columnsChanged.remove(this.handleColumnsChanged);
    }
    super.detach();
  }

  protected isPending(dataSource: DataSource | null): boolean {
    if (this.awaitingDataChange || this.awaitingColumnsChange) {
      return true;
    }

    if (!dataSource) {
      return this.dataController?.isStateLoading?.() === true;
    }

    return dataSource.isLoading()
      || this.dataController?.isDataSourceAdapterApplying === true
      || this.isInitializingColumns(dataSource)
      || (!dataSource.isLoaded() && this.instance.isReady?.() === false);
  }

  protected startsLoading(e: ServerRenderingOptionChange): boolean {
    if (e.name === 'dataSource') {
      const clearsDataSource = (e.fullName ?? e.name) === 'dataSource' && !e.value;
      this.awaitingDataChange = this.tracksDataChanges && !clearsDataSource;
      if (clearsDataSource) {
        this.awaitingColumnsChange = false;
      }
      return true;
    }

    if (this.isReapplyingColumns(e)) {
      this.awaitingColumnsChange = true;
      return true;
    }

    return false;
  }

  protected onLoadError(): void {
    this.failedDataSource = this.dataSource;
    this.awaitingDataChange = false;
    this.awaitingColumnsChange = false;
  }

  private readonly handleDataChanged = (): void => {
    this.awaitingDataChange = false;
    this.handleChanged();
  };

  private readonly handleColumnsChanged = (e?: ColumnsChangedEvent): void => {
    if (this.awaitingColumnsChange && e?.changeTypes?.columns && e.optionNames?.all) {
      this.awaitingColumnsChange = false;
      this.handleChanged();
    }
  };

  private isInitializingColumns(dataSource: DataSource): boolean {
    if (this.columnsApplied || this.failedDataSource === dataSource || !dataSource.isLoaded()) {
      return false;
    }

    if (typeof this.columnsController?.isDataSourceAdapterApplied !== 'function') {
      return false;
    }

    this.columnsApplied = this.columnsController.isDataSourceAdapterApplied() === true;
    return !this.columnsApplied;
  }

  private isReapplyingColumns(e: ServerRenderingOptionChange): boolean {
    const { name, fullName = name } = e;
    return (fullName === 'columns' || COLUMN_LOOKUP_OPTION.test(fullName) || name === 'customizeColumns')
      && this.tracksColumnsChanges
      && this.columnsController.isDataSourceAdapterApplied?.() === true;
  }
}
