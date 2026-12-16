import {
  describe, expect, it, jest,
} from '@jest/globals';
import { CustomStore } from '@js/common/data/custom_store';
import type { DeferredObj } from '@js/core/utils/deferred';
import { Deferred } from '@js/core/utils/deferred';
import { DataSource } from '@ts/data/data_source/data_source';
import DataController from '@ts/ui/collection/data_controller';

const createController = (loadResult: DeferredObj<unknown>): {
  dataSource: DataSource;
  controller: DataController;
} => {
  const dataSource = new DataSource({
    store: new CustomStore({
      key: 'id',
      load: () => loadResult.promise(),
    }),
  });

  return { dataSource, controller: new DataController(dataSource) };
};

describe('DataController.loadFromStore', () => {
  it('should report a pending store request until the load is resolved', () => {
    const loadResult = Deferred();
    const { dataSource, controller } = createController(loadResult);

    controller.loadFromStore({});

    expect(dataSource._hasPendingStoreRequests()).toBe(true);
    expect(dataSource.isLoading()).toBe(false);

    loadResult.resolve([{ id: 1 }]);

    expect(dataSource._hasPendingStoreRequests()).toBe(false);
  });

  it('should stop reporting a pending store request when the load is rejected', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const loadResult = Deferred();
    const { dataSource, controller } = createController(loadResult);

    controller.loadFromStore({});
    loadResult.reject(new Error('load failed'));

    expect(dataSource._hasPendingStoreRequests()).toBe(false);

    errorSpy.mockRestore();
  });
});
