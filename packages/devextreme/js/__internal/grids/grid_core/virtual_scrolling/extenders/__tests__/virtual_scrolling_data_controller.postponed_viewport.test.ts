import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import type { LoadOptions } from '@js/common/data';
import { CustomStore } from '@js/common/data';
import { Deferred } from '@js/core/utils/deferred';
import type { Properties } from '@js/ui/data_grid';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { DataChange } from '@ts/grids/grid_core/data_controller/types';

type GridInstance = Awaited<ReturnType<typeof createDataGrid>>['instance'];

interface Row { id: number; value: string }

interface LoadResult { data: Row[]; totalCount: number }

interface VirtualScrollingDataController {
  setViewportPosition: (position: number) => void;
}

const LOAD_DELAY = 1000;
const SCROLL_DELAY = 100;
const SCROLL_POSITION = 3000;
const ROW_HEIGHT = 20;
const PAGE_SIZE = 20;
const EXPECTED_PAGE_INDEX = Math.floor(SCROLL_POSITION / ROW_HEIGHT / PAGE_SIZE);
const ROW_COUNT = 1000;
const DATA: Row[] = Array.from({ length: ROW_COUNT }, (_, i) => ({ id: i + 1, value: `row ${i + 1}` }));

const createStore = (loads: LoadOptions[]): CustomStore => new CustomStore({
  key: 'id',
  load: (loadOptions: LoadOptions): Promise<LoadResult> => {
    loads.push(loadOptions);

    return new Promise((resolve) => {
      // eslint-disable-next-line no-restricted-globals
      setTimeout(() => {
        const skip = loadOptions.skip ?? 0;
        const take = loadOptions.take ?? ROW_COUNT;

        resolve({ data: DATA.slice(skip, skip + take), totalCount: ROW_COUNT });
      }, LOAD_DELAY);
    });
  },
  update: (): Promise<void> => Promise.resolve(),
});

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await flushAsync();
  }
};

const createGrid = async (
  loads: LoadOptions[],
  options: Properties = {},
): ReturnType<typeof createDataGrid> => {
  const grid = await createDataGrid({
    dataSource: createStore(loads),
    remoteOperations: true,
    height: 400,
    scrolling: { mode: 'virtual' },
    ...options,
  });
  await settle();
  loads.length = 0;
  return grid;
};

const scrollTo = (instance: GridInstance, position: number): void => {
  (instance.getController('data') as unknown as VirtualScrollingDataController)
    .setViewportPosition(position);
};

const scrollDuringLoad = async (instance: GridInstance): Promise<void> => {
  jest.advanceTimersByTime(SCROLL_DELAY);
  scrollTo(instance, SCROLL_POSITION);
  await settle();
};

const trackChanges = (instance: GridInstance): DataChange[] => {
  const changes: DataChange[] = [];
  instance.getController('data').changed.add((change: DataChange) => {
    changes.push(change);
  });
  return changes;
};

const failNextLoad = (instance: GridInstance, loads: LoadOptions[]): void => {
  const store = instance.getDataSource().store() as CustomStore;

  jest.spyOn(store, 'load').mockImplementationOnce((loadOptions) => {
    const result = Deferred<LoadResult>();

    loads.push(loadOptions as LoadOptions);
    // eslint-disable-next-line no-restricted-globals
    setTimeout(() => { result.reject(new Error('The load failed')); }, LOAD_DELAY);

    return result.promise() as ReturnType<CustomStore['load']>;
  });
};

const expectViewportRowsLoaded = (instance: GridInstance, loads: LoadOptions[]): void => {
  expect(loads).toHaveLength(2);
  expect(loads[1].skip).toBeGreaterThan(0);
  expect(instance.getVisibleRows().length).toBeGreaterThan(0);
  expect(instance.getVisibleRows()[0].key).toBeGreaterThan(1);
  expect(instance.pageIndex()).toBe(EXPECTED_PAGE_INDEX);
};

describe('Virtual scrolling data controller — viewport scrolled during a load (T1339511)', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('loads the viewport rows after dataSource.reload()', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    instance.getDataSource().reload();
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('loads the viewport rows after refresh() and repaints only the changes', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);
    const changes = trackChanges(instance);

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    instance.refresh();
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
    const lastRefresh = changes.filter((change) => change.changeType === 'refresh').at(-1);

    expect(lastRefresh).toMatchObject({ repaintChangesOnly: true });
  });

  it('loads the viewport rows after refresh(true)', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    instance.refresh(true);
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('loads the viewport rows after sorting', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    instance.columnOption('id', 'sortOrder', 'asc');
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('shows the viewport rows without one more load when the data is paged locally', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads, { remoteOperations: false });

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    instance.getDataSource().reload();
    await scrollDuringLoad(instance);

    expect(loads).toHaveLength(1);
    expect(instance.getVisibleRows()[0]?.key).toBeGreaterThan(1);
    expect(instance.pageIndex()).toBe(EXPECTED_PAGE_INDEX);
  });

  it('loads the viewport rows after saving an edit', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads, {
      editing: { mode: 'cell', allowUpdating: true },
    });

    instance.cellValue(0, 'value', 'changed');
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    instance.saveEditData();
    await flushAsync();
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('loads the viewport rows after a failed reload', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    failNextLoad(instance, loads);
    instance.getDataSource().reload().catch(() => {});
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('does not add loads or full repaints when scrolling twice during its own load', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);
    const changes = trackChanges(instance);

    scrollTo(instance, SCROLL_POSITION);
    jest.advanceTimersByTime(SCROLL_DELAY);
    scrollTo(instance, SCROLL_POSITION * 2);
    await settle();

    const refreshChanges = changes.filter((change) => change.changeType === 'refresh');

    expect(loads).toHaveLength(2);
    expect(refreshChanges).toHaveLength(2);
    expect(refreshChanges.every((change) => change.repaintChangesOnly === true)).toBe(true);
  });

  it('loads the viewport rows after a failed refresh()', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    failNextLoad(instance, loads);
    instance.refresh().catch(() => {});
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('loads the viewport rows after its own load fails', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    failNextLoad(instance, loads);
    scrollTo(instance, SCROLL_POSITION * 2);
    await scrollDuringLoad(instance);

    expectViewportRowsLoaded(instance, loads);
  });

  it('handles the postponed load as a scroll load', async () => {
    const loads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);
    const dataController = instance.getController('data');
    const viewportChangingStates: boolean[] = [];

    dataController.loadingChanged.add((isLoading: boolean) => {
      if (isLoading) {
        viewportChangingStates.push(dataController.isViewportChanging());
      }
    });

    scrollTo(instance, SCROLL_POSITION);
    jest.advanceTimersByTime(SCROLL_DELAY);
    scrollTo(instance, SCROLL_POSITION * 2);
    await settle();

    expect(viewportChangingStates).toEqual([true, true]);
  });

  it('does not load the old data source when it is replaced during a scroll load', async () => {
    const loads: LoadOptions[] = [];
    const newLoads: LoadOptions[] = [];
    const { instance } = await createGrid(loads);

    scrollTo(instance, SCROLL_POSITION);
    jest.advanceTimersByTime(SCROLL_DELAY);
    scrollTo(instance, SCROLL_POSITION * 2);
    instance.option('dataSource', createStore(newLoads));
    await settle();

    expect(loads).toHaveLength(1);
    expect(newLoads.length).toBeGreaterThan(0);
  });
});
