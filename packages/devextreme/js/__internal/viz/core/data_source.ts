/* eslint-disable no-continue */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable no-restricted-syntax */

import { noop } from '@ts/core/utils/common';
import type { DataSource } from '@ts/data/data_source/data_source';
import { DataHelperMixin } from '@ts/data/m_data_helper';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { BaseWidgetInstance } from '@ts/viz/core/base_widget';

export interface DataSourcePluginMembers {
  _dataIsLoaded: () => boolean;
  _dataSourceItems: () => ThemeValue;
  _updateDataSource: () => void;
}

type DataSourceHost = BaseWidgetInstance & DataSourcePluginMembers & {
  _dataSource?: DataSource;
  _dataSourceChangedHandler: () => void;
  _refreshDataSource: typeof DataHelperMixin._refreshDataSource;
};

const { postCtor } = DataHelperMixin;
let name;
const members = {
  _dataSourceLoadErrorHandler(this: DataSourceHost): void {
    this._dataSourceChangedHandler();
  },

  _dataSourceOptions(): { paginate: boolean } {
    return { paginate: false };
  },

  _updateDataSource(this: DataSourceHost): void {
    this._refreshDataSource();
    if (!this.option('dataSource')) {
      this._dataSourceChangedHandler();
    }
  },

  _dataIsLoaded(this: DataSourceHost): boolean {
    return !this._dataSource || this._dataSource.isLoaded();
  },

  _dataSourceItems(this: DataSourceHost): ThemeValue {
    return this._dataSource?.items();
  },
};

for (name in DataHelperMixin) {
  if (name === 'postCtor') {
    continue;
  }

  members[name] = DataHelperMixin[name];
}

export const plugin = {
  name: 'data_source',
  init(this: DataSourceHost): void {
    postCtor.call(this);
  },
  dispose: noop,
  members,
};
