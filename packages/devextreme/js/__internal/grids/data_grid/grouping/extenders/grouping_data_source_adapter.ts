import type { DeferredObj } from '@js/core/utils/deferred';
import type { Grouping } from '@js/ui/data_grid';
import type { DataSource } from '@ts/data/data_source/data_source';
import gridCore from '@ts/grids/data_grid/core';
import type DataSourceAdapter from '@ts/grids/grid_core/data_source_adapter/data_source_adapter';
import type { LoadOperation, OperationTypes } from '@ts/grids/grid_core/data_source_adapter/types';
import type { ModuleType, RowKey } from '@ts/grids/grid_core/types';

import { GroupingHelper as CollapsedGroupingHelper } from '../grouping_collapsed';
import type { GroupingHelper } from '../grouping_core';
import { GroupingHelper as ExpandedGroupingHelper } from '../grouping_expanded';
import type {
  ForeachGroupsResult,
  GroupInfoLevel,
  GroupingDataSourceAdapter,
  GroupingLoadOperation,
  GroupItemData,
} from '../types';

export const groupingDataSourceAdapterExtender = (
  Base: ModuleType<DataSourceAdapter>,
): ModuleType<GroupingDataSourceAdapter> => class GroupingDataSourceAdapterExtender extends Base {
  public _grouping!: GroupingHelper;

  public init(dataSource?: DataSource): void {
    super.init(dataSource);
    this._initGroupingHelper();
  }

  private _initGroupingHelper(options?: LoadOperation): void {
    const grouping = this._grouping;
    const isAutoExpandAll: Grouping['autoExpandAll'] = this.option('grouping.autoExpandAll');
    const isFocusedRowEnabled = this.option('focusedRowEnabled');
    const remoteOperations = options?.remoteOperations ?? this.remoteOperations();
    const isODataRemoteOperations = remoteOperations.filtering
      && remoteOperations.sorting
      && remoteOperations.paging;

    if (
      isODataRemoteOperations
      && !remoteOperations.grouping
      && (isAutoExpandAll || !isFocusedRowEnabled)
    ) {
      if (!grouping || grouping instanceof CollapsedGroupingHelper) {
        this._grouping = new ExpandedGroupingHelper(this);
      }
    } else if (!grouping || grouping instanceof ExpandedGroupingHelper) {
      this._grouping = new CollapsedGroupingHelper(this);
    }
  }

  public totalItemsCount(): number {
    const totalCount = super.totalItemsCount();
    const needTotalCountCorrection = totalCount > 0
      && this._dataSource.group()
      && this._dataSource.requireTotalCount();

    return needTotalCountCorrection
      ? totalCount + this._grouping.totalCountCorrection()
      : totalCount;
  }

  public itemsCount(): number {
    return this._dataSource.group()
      ? this._grouping.itemsCount() || 0
      : super.itemsCount();
  }

  protected isGroupItemCountable(item: GroupItemData): boolean {
    return this._grouping.isGroupItemCountable(item);
  }

  public isRowExpanded(key: RowKey): boolean {
    // @ts-expect-error group row keys are paths
    const groupInfo = this._grouping.findGroupInfo(key);
    return groupInfo ? groupInfo.isExpanded : !this._grouping.allowCollapseAll();
  }

  public collapseAll(groupIndex?: number): boolean {
    return this._collapseExpandAll(groupIndex, false);
  }

  public expandAll(groupIndex?: number): boolean {
    return this._collapseExpandAll(groupIndex, true);
  }

  private _collapseExpandAll(groupIndex: number | undefined, isExpand: boolean): boolean {
    const dataSource = this._dataSource;
    const group = dataSource.group();
    const groups = gridCore.normalizeSortingInfo(group || []);

    if (groups.length) {
      for (let i = 0; i < groups.length; i += 1) {
        if (groupIndex === undefined || groupIndex === i) {
          groups[i].isExpanded = isExpand;
        } else if (group?.[i]) {
          groups[i].isExpanded = group[i].isExpanded;
        }
      }
      // @ts-expect-error normalizeSortingInfo() types selector wider than public KeySelector
      dataSource.group(groups);
      this._grouping.foreachGroups((groupInfo, parents) => {
        if (groupIndex === undefined || groupIndex === parents.length - 1) {
          groupInfo.isExpanded = isExpand;
        }
      }, false, true);

      this.resetPagesCache();
    }
    return true;
  }

  // eslint-disable-next-line @typescript-eslint/no-misused-promises -- callers wait on the result
  public refresh(options: LoadOperation, operationTypes: OperationTypes): ForeachGroupsResult {
    super.refresh(options, operationTypes);

    return this._grouping.refresh(options, operationTypes);
  }

  public changeRowExpand(path: RowKey): DeferredObj<unknown> | undefined {
    const dataSource = this._dataSource;

    if (!dataSource.group()) {
      return undefined;
    }

    dataSource.beginLoading();
    if (this._lastLoadOptions) {
      this._lastLoadOptions.groupExpand = true;
    }
    return this._changeRowExpandCore(path).always(() => {
      dataSource.endLoading();
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-misused-promises -- callers wait on the result
  protected _changeRowExpandCore(path: RowKey): DeferredObj<unknown> {
    // @ts-expect-error group row keys are paths
    return this._grouping.changeRowExpand(path);
  }

  /// #DEBUG
  private getGroupsInfo(): GroupInfoLevel {
    return this._grouping.groupsInfo;
  }

  /// #ENDDEBUG
  private _hasGroupLevelsExpandState(
    group: LoadOperation['storeLoadOptions']['group'],
    isExpanded: boolean,
  ): boolean {
    return Array.isArray(group)
      && group.some((level) => typeof level === 'object' && level.isExpanded === isExpanded);
  }

  protected _customizeRemoteOperations(
    options: LoadOperation,
    operationTypes: OperationTypes,
  ): void {
    const remoteOperations = options.remoteOperations ?? {};

    if (options.storeLoadOptions.group) {
      if (remoteOperations.grouping && !options.isCustomLoading) {
        if (
          !remoteOperations.groupPaging
          || this._hasGroupLevelsExpandState(options.storeLoadOptions.group, true)
        ) {
          remoteOperations.paging = false;
        }
      }

      if (
        !remoteOperations.grouping
        && (
          !remoteOperations.sorting
          || !remoteOperations.filtering
          || options.isCustomLoading
          || this._hasGroupLevelsExpandState(options.storeLoadOptions.group, false)
        )
      ) {
        remoteOperations.paging = false;
      }
    } else if (!options.isCustomLoading && remoteOperations.paging && operationTypes.grouping) {
      this.resetCache();
    }

    super._customizeRemoteOperations(options, operationTypes);
  }

  protected _handleDataLoading(options: GroupingLoadOperation): void {
    super._handleDataLoading(options);
    this._initGroupingHelper(options);
    return this._grouping.handleDataLoading(options);
  }

  public customizeLoadResultHandler(options: GroupingLoadOperation): void {
    return this._grouping.handleDataLoaded(options, super.customizeLoadResultHandler.bind(this));
  }

  protected customizeLoadResultHandlerCore(options: GroupingLoadOperation): void {
    return this._grouping.handleDataLoadedCore(
      options,
      super.customizeLoadResultHandlerCore.bind(this),
    );
  }
};
