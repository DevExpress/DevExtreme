import type { DeferredObj } from '@js/core/utils/deferred';
import type { DataExpressionMixinOptions } from '@js/ui/editor/ui.data_expression';
import type { Getter } from '@ts/core/utils/data';
import type { DataHelperMixinMembers } from '@ts/data/types';
import type DataController from '@ts/ui/collection/data_controller';

/* eslint-disable @typescript-eslint/method-signature-style */
export interface DataExpressionMixinMembers<TDataSource>
  extends DataHelperMixinMembers<TDataSource> {
  _dataSource: TDataSource;
  _dataController: DataController;
  _valueGetter: Getter;
  _displayGetter: Getter;
  _loadValueDeferred?: DeferredObj<unknown>;
  _dataExpressionDefaultOptions(): DataExpressionMixinOptions;
  _initDataExpressions(): void;
  _itemsToDataSource(): void;
  _compileDisplayGetter(): void;
  _displayGetterExpr(): DataExpressionMixinOptions['displayExpr'];
  _compileValueGetter(): void;
  _valueGetterExpr(): NonNullable<DataExpressionMixinOptions['valueExpr']>;
  _loadValue(value?: unknown): Promise<unknown>;
  _rejectValueLoading(): void;
  _getCurrentValue(): unknown;
  _unwrappedValue(value?: unknown): unknown;
  _getItemKey(value: NonNullable<unknown>): unknown;
  _isValueEquals(value1: unknown, value2: unknown): boolean;
  _compareByCompositeKey(value1: unknown, value2: unknown, key: string[]): boolean;
  _compareByKey(value1: NonNullable<unknown>, value2: NonNullable<unknown>, key: string): boolean;
  _compareValues(value1: unknown, value2: unknown): boolean;
  _initDynamicTemplates(): void;
  _setCollectionWidgetItemTemplate(): void;
  _getCollectionKeyExpr(): NonNullable<DataExpressionMixinOptions['valueExpr']> | null;
  _dataExpressionOptionChanged(args: { name: string }): void;
}
/* eslint-enable @typescript-eslint/method-signature-style */
