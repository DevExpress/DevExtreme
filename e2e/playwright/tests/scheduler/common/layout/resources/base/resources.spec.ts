import type { Page } from '@playwright/test';
import type { Properties, ViewType } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../../helpers/const';
import { createWidget } from '../../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../../helpers/screenshots';
import Scheduler from '../../../../../../models/scheduler';
import { createDataSetForScreenShotTests, resourceDataSource } from '../../utils';

const createScheduler = async (
  page: Page,
  view: ViewType,
  resourcesValue?: Properties['resources'],
): Promise<void> => {
  await createWidget(page, 'dxScheduler', {
    dataSource: createDataSetForScreenShotTests(),
    currentDate: new Date(2020, 6, 15),
    views: [view],
    currentView: view,
    resources: resourcesValue,
    height: 600,
  });
};

test.describe('Scheduler: Resources layout', () => {
  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  [undefined, resourceDataSource].forEach((resourcesValue) => {
    (['agenda', 'day', 'week', 'month', 'workWeek'] as const).forEach((view) => {
      test(`Base views layout test with resources(view='${view})', resource=${!!resourcesValue}`, async ({ page }) => {
        await createScheduler(page, view, resourcesValue);

        const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

        await scheduler.toolbar.element.click();
        await scheduler.getAppointment('1 appointment', 0).element.click();
        await scheduler.appointmentTooltip.expectVisible();

        await testScreenshot(page, `resource(view=${view}-resource=${!!resourcesValue}).png`);
      });
    });
  });

  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  [undefined, resourceDataSource].forEach((resourcesValue) => {
    (['timelineDay', 'timelineWeek', 'timelineMonth', 'timelineWorkWeek'] as const).forEach((view) => {
      test(`Timeline views layout test with resources(view='${view})', resource=${!!resourcesValue}`, async ({ page }) => {
        await createScheduler(page, view, resourcesValue);

        const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

        /*
         * If appointment position is the same in the next view,then mouse doesn't change
         * their position and doesn't trigger hover effect. This is the reason for the instability
         * of the tests. The following operation ensures that the mouse position is changed.
         */
        await scheduler.toolbar.element.click();
        await scheduler.getAppointment('1 appointment', 0).element.click();
        await scheduler.appointmentTooltip.expectVisible();

        await testScreenshot(page, `resource(view=${view}-resource=${!!resourcesValue}).png`);
      });
    });
  });

  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  test('Scheduler should have correct height in month view (T927862)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      dataSource: [],
      views: ['month'],
      currentView: 'month',
      height: 800,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    const getBottom = (element: Element): number => element.getBoundingClientRect().bottom;

    await expect.poll(async () => {
      const [dataTableBottom, workspaceBottom] = await Promise.all([
        scheduler.dateTable.evaluate(getBottom),
        scheduler.workspaceScrollable.evaluate(getBottom),
      ]);

      return dataTableBottom - workspaceBottom;
    }).toBe(0);
  });
});
