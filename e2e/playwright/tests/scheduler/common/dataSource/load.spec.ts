import type { Page } from '@playwright/test';
import type { LoadOptions } from 'devextreme/common/data';
import type { Appointment, Properties } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

interface TestOptions {
  startDate?: Date;
  endDate?: Date;
  loadCount?: number;
}

type TestWindow = Window & { testOptions?: TestOptions };

const getWindow = (page: Page): Promise<TestOptions | undefined> => page.evaluate(
  () => (window as TestWindow).testOptions,
);
const repaint = (page: Page): Promise<void> => page.evaluate(() => {
  (window as any).widget.repaint();
});

// The store reports a push once the data source has aggregated it. The scheduler subscribed to the
// report first and starts its reloads in it, so the data source loads until the last one ends.
const pushDataToStore = async (
  page: Page,
  key: unknown,
  data: unknown,
): Promise<void> => page.evaluate(({ storeKey, storeData }) => new Promise<void>((resolve) => {
  const dataSource = (window as any).widget.getDataSource();
  const store = dataSource.store();
  const onLoadingChanged = (isLoading: boolean): void => {
    if (!isLoading) {
      dataSource.off('loadingChanged', onLoadingChanged);
      resolve();
    }
  };
  const onPush = (): void => {
    store.off('push', onPush);

    if (dataSource.isLoading()) {
      dataSource.on('loadingChanged', onLoadingChanged);
    } else {
      resolve();
    }
  };

  store.on('push', onPush);
  store.push([{ type: 'update', key: storeKey, data: storeData }]);
}), { storeKey: key, storeData: data });

const createSchedulerWithLoadOptions = async (
  page: Page,
  groupByDate: boolean,
): Promise<void> => createWidget(page, 'dxScheduler', (groupByDateArg: boolean): Properties => ({
  // @ts-expect-error load-only data source
  dataSource: {
    load: (loadOptions: LoadOptions) => {
      const { startDate, endDate } = loadOptions;

      // added dates to global scope because there isn't another acceptable way to test them
      (window as TestWindow).testOptions = {
        startDate,
        endDate,
      };
    },
  },
  currentDate: new Date(2021, 4, 11),
  width: 700,
  height: 500,
  startDayHour: 0,
  endDayHour: 3,
  groupByDate: groupByDateArg,
  views: ['week'],
  currentView: 'week',
}), DEFAULT_SELECTOR, { arg: groupByDate });

test.describe('Scheduler - DataSource loading', () => {
  test('it should correctly load items with post processing', async ({ page }) => {
    await createWidget(page, 'dxScheduler', () => ({
      dataSource: {
        store: [
          {
            text: 'appt-0',
            startDate: new Date(2021, 3, 26, 9, 30),
            endDate: new Date(2021, 3, 26, 11, 30),
          }, {
            text: 'appt-1',
            startDate: new Date(2021, 3, 27, 9, 30),
            endDate: new Date(2021, 3, 27, 11, 30),
          }, {
            text: 'appt-2',
            startDate: new Date(2021, 3, 28, 9, 30),
            endDate: new Date(2021, 3, 28, 11, 30),
          },
        ],
        postProcess: (items: Appointment[]) => [items[0]],
      },
      views: ['workWeek'],
      currentView: 'workWeek',
      currentDate: new Date(2021, 3, 27),
      startDayHour: 9,
      endDayHour: 19,
      height: 600,
      width: 800,
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment0 = scheduler.getAppointment('appt-0');

    await expect(scheduler.appointments).toHaveCount(1);
    await expect(appointment0.element).toBeAttached();
  });

  [true, false].forEach((groupByDate) => {
    test(`it should have start and end date in load options groupByDate=${groupByDate}`, async ({ page }) => {
      await createSchedulerWithLoadOptions(page, groupByDate);

      await expect.poll(async () => (await getWindow(page))?.startDate)
        .toEqual(new Date(2021, 4, 9));
      await expect.poll(async () => (await getWindow(page))?.endDate)
        .toEqual(new Date(2021, 4, 15, 2, 59));
    });

    test(`it should have dates in load options when view dates changing. groupByDate=${groupByDate}`, async ({ page }) => {
      await createSchedulerWithLoadOptions(page, groupByDate);

      const { toolbar } = new Scheduler(page, DEFAULT_SELECTOR);

      await toolbar.navigator.nextButton.click();

      await expect.poll(async () => (await getWindow(page))?.startDate)
        .toEqual(new Date(2021, 4, 16));
      await expect.poll(async () => (await getWindow(page))?.endDate)
        .toEqual(new Date(2021, 4, 22, 2, 59));
    });
  });

  test('it should not call additional DataSource loads after repaint', async ({ page }) => {
    await page.evaluate(() => {
      (window as TestWindow).testOptions = {
        loadCount: 0,
      };
      (window as any).widget = ($('#container') as any)
        .dxScheduler({
          dataSource: {
            store: new (window as any).DevExpress.data.ArrayStore({
              data: [],
              onLoaded: () => { (window as TestWindow).testOptions!.loadCount! += 1; },
            }),
          },
        }).dxScheduler('instance');
    });

    await repaint(page);
    await repaint(page);
    await repaint(page);

    await pushDataToStore(page, 0, {});

    expect((await getWindow(page))?.loadCount).toBe(2);
  });
});
