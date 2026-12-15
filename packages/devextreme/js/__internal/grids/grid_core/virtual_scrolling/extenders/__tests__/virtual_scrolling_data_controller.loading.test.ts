import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { Callback } from '@js/core/utils/callbacks';
import type { DeferredObj } from '@js/core/utils/deferred';
import { Deferred } from '@js/core/utils/deferred';
import CustomStore from '@js/data/custom_store';
import type { DataGridScrollMode } from '@js/ui/data_grid';
import type { DataGridInstance } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';

interface VirtualScrollingDataController {
  pageChanged: Callback<[number?]>;
  viewportSize: (size?: number) => number;
  setViewportPosition: (position: number) => void;
  updateViewport: () => void;
}

interface LoadResult {
  data: { id: number }[];
  totalCount: number;
}

interface RemoteStore {
  store: CustomStore;
  requestedSkips: number[];
  completeLoads: () => Promise<void>;
  failLoads: () => Promise<void>;
}

interface GridOptions {
  scrollingMode?: DataGridScrollMode;
  remoteOperations?: boolean;
}

interface Grid {
  instance: DataGridInstance;
  dataController: VirtualScrollingDataController;
  scrollToRow: (rowIndex: number) => void;
}

const ROW_HEIGHT = 20;
const PAGE_SIZE = 50;
const VIEWPORT_SIZE = 10;
const ROWS = Array.from({ length: 500 }, (_, index) => ({ id: index + 1 }));

const createRemoteStore = (rows = ROWS): RemoteStore => {
  const requestedSkips: number[] = [];
  let pendingLoads: { complete: () => void; fail: () => void }[] = [];

  const settleLoads = async (method: 'complete' | 'fail'): Promise<void> => {
    const loads = pendingLoads;

    pendingLoads = [];
    loads.forEach((load) => { load[method](); });
    await flushAsync();
  };

  const store = new CustomStore({
    key: 'id',
    load: ({ skip = 0, take = rows.length }): DeferredObj<LoadResult> => {
      const result = Deferred<LoadResult>();

      requestedSkips.push(skip);
      pendingLoads.push({
        complete: () => {
          result.resolve({ data: rows.slice(skip, skip + take), totalCount: rows.length });
        },
        fail: () => { result.reject(new Error('The load failed')); },
      });

      return result;
    },
  });

  return {
    store,
    requestedSkips,
    completeLoads: (): Promise<void> => settleLoads('complete'),
    failLoads: (): Promise<void> => settleLoads('fail'),
  };
};

const createGrid = async (
  remoteStore: RemoteStore,
  { scrollingMode = 'virtual', remoteOperations = true }: GridOptions = {},
): Promise<Grid> => {
  const { instance } = await createDataGrid({
    dataSource: remoteStore.store,
    keyExpr: undefined,
    remoteOperations,
    height: VIEWPORT_SIZE * ROW_HEIGHT,
    paging: { pageSize: PAGE_SIZE },
    scrolling: { mode: scrollingMode },
    errorRowEnabled: false,
  });
  const dataController = instance
    .getController('data') as unknown as VirtualScrollingDataController;

  await remoteStore.completeLoads();
  dataController.viewportSize(VIEWPORT_SIZE);

  return {
    instance,
    dataController,
    scrollToRow: (rowIndex): void => {
      dataController.setViewportPosition(rowIndex * ROW_HEIGHT);
    },
  };
};

const reloadDataSource = (instance: DataGridInstance): void => {
  instance.getDataSource().reload().catch(() => {});
};

const refresh = (instance: DataGridInstance): void => {
  instance.refresh().catch(() => {});
};

const refreshChangesOnly = (instance: DataGridInstance): void => {
  instance.refresh(true).catch(() => {});
};

const getFirstVisibleKey = (
  instance: DataGridInstance,
): unknown => instance.getVisibleRows()[0]?.key;

describe('Virtual scrolling data controller - scrolling while data is loading', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  describe('when the load is not caused by scrolling (T1339511)', () => {
    const LOADS: { caseName: string; startLoading: (instance: DataGridInstance) => void }[] = [
      {
        caseName: 'dataSource.reload()',
        startLoading: reloadDataSource,
      },
      {
        caseName: 'refresh()',
        startLoading: refresh,
      },
      {
        caseName: 'refresh(true)',
        startLoading: refreshChangesOnly,
      },
      {
        caseName: 'sorting',
        startLoading: (instance): void => { instance.columnOption('id', 'sortOrder', 'asc'); },
      },
    ];

    it.each(LOADS)('should load the rows of the viewport scrolled during $caseName', async ({ startLoading }) => {
      const remoteStore = createRemoteStore();
      const { instance, dataController, scrollToRow } = await createGrid(remoteStore);
      const pageChanged = jest.fn();

      dataController.pageChanged.add(pageChanged);

      startLoading(instance);
      await flushAsync();
      scrollToRow(200);
      await remoteStore.completeLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 0, 200]);

      await remoteStore.completeLoads();

      expect(getFirstVisibleKey(instance)).toBe(201);
      expect(instance.pageIndex()).toBe(4);
      expect(remoteStore.requestedSkips).toEqual([0, 0, 200]);
      expect(pageChanged).not.toHaveBeenCalled();
    });

    it('should show the rows of the viewport scrolled during the load when data is paged locally', async () => {
      const remoteStore = createRemoteStore();
      const { instance, scrollToRow } = await createGrid(remoteStore, { remoteOperations: false });

      reloadDataSource(instance);
      await flushAsync();
      scrollToRow(200);
      await remoteStore.completeLoads();

      expect(getFirstVisibleKey(instance)).toBe(201);
      expect(instance.pageIndex()).toBe(4);
    });

    it('should not load anything else when the viewport is not scrolled during the load', async () => {
      const remoteStore = createRemoteStore();
      const { instance } = await createGrid(remoteStore);

      reloadDataSource(instance);
      await flushAsync();
      await remoteStore.completeLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 0]);
      expect(getFirstVisibleKey(instance)).toBe(1);
    });

    it('should not load the viewport that is updated without scrolling during the load', async () => {
      const remoteStore = createRemoteStore(ROWS.slice(0, 5));
      const { instance, dataController } = await createGrid(remoteStore, { scrollingMode: 'infinite' });
      const load = jest.spyOn(instance.getDataSource(), 'load');

      dataController.viewportSize(PAGE_SIZE + VIEWPORT_SIZE);
      refresh(instance);
      await flushAsync();
      dataController.updateViewport();
      await remoteStore.completeLoads();

      expect(load).toHaveBeenCalledTimes(1);
    });

    it('should not load the scrolled viewport after the load fails', async () => {
      const remoteStore = createRemoteStore();
      const { instance, scrollToRow } = await createGrid(remoteStore);

      reloadDataSource(instance);
      await flushAsync();
      scrollToRow(200);
      await remoteStore.failLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 0]);
    });

    it('should not load the scrolled viewport when the grid goes to the loaded page', async () => {
      const remoteStore = createRemoteStore();
      const { instance, scrollToRow } = await createGrid(remoteStore);

      instance.pageIndex(5).catch(() => {});
      await flushAsync();
      scrollToRow(200);
      await remoteStore.completeLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 250]);
      expect(instance.pageIndex()).toBe(5);
    });
  });

  describe('when the load is caused by scrolling', () => {
    it('should load the rows of the viewport scrolled during the load', async () => {
      const remoteStore = createRemoteStore();
      const { instance, scrollToRow } = await createGrid(remoteStore);

      scrollToRow(200);
      await flushAsync();
      scrollToRow(400);
      await remoteStore.completeLoads();
      await remoteStore.completeLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 200, 400]);
      expect(getFirstVisibleKey(instance)).toBe(401);
    });

    it('should not load the scrolled viewport again after the next load', async () => {
      const remoteStore = createRemoteStore();
      const { instance, dataController, scrollToRow } = await createGrid(remoteStore);

      scrollToRow(200);
      await flushAsync();
      scrollToRow(400);
      await remoteStore.completeLoads();
      await remoteStore.completeLoads();

      dataController.viewportSize(PAGE_SIZE + VIEWPORT_SIZE);
      reloadDataSource(instance);
      await flushAsync();
      await remoteStore.completeLoads();

      expect(remoteStore.requestedSkips).toEqual([0, 200, 400, 400]);
    });
  });
});
