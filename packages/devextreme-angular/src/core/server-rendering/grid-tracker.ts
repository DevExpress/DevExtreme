import { ServerRenderingTracker, type ServerRenderingOptionChange } from './tracker';

const COLUMN_LOOKUP_OPTION = /^columns\[\d+\]\.lookup(\.|$)/;

export class GridServerRenderingTracker extends ServerRenderingTracker {
  private readonly dataController = this.instance.getController?.('data');

  private readonly columnsController = this.instance.getController?.('columns');

  private readonly tracksDataChanges = typeof this.dataController?.changed?.add === 'function';

  private readonly tracksColumnsChanges = typeof this.columnsController?.columnsChanged?.add === 'function';

  private failedDataSource?: unknown;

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

  protected isPending(dataSource: any): boolean {
    if (this.awaitingDataChange || this.awaitingColumnsChange) {
      return true;
    }

    if (!dataSource) {
      return this.dataController?.isStateLoading?.() === true;
    }

    return dataSource.isLoading()
      || this.dataController?.isDataSourceAdapterApplying === true
      || this.isInitializingColumns(dataSource)
      || (dataSource.isLoaded?.() === false && this.instance.isReady?.() === false);
  }

  protected startsLoading(e: ServerRenderingOptionChange): boolean {
    if (e.name === 'dataSource') {
      this.awaitingDataChange = this.tracksDataChanges;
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
  }

  private readonly handleDataChanged = (): void => {
    this.awaitingDataChange = false;
    this.handleChanged();
  };

  private readonly handleColumnsChanged = (): void => {
    if (this.awaitingColumnsChange) {
      this.awaitingColumnsChange = false;
      this.handleChanged();
    }
  };

  private isInitializingColumns(dataSource: unknown): boolean {
    if (this.columnsApplied || this.failedDataSource === dataSource) {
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
