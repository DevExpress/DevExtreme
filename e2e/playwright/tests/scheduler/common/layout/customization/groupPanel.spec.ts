import type { Page } from '@playwright/test';
import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { insertStylesheetRulesToPage } from '../../../../../helpers/domUtils';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import Scheduler from '../../../../../models/scheduler';

const createScheduler = async (
  page: Page,
  additionalProps: Record<string, unknown>,
): Promise<void> => {
  await createWidget(page, 'dxScheduler', {
    currentDate: new Date(2021, 4, 11),
    height: 500,
    width: 700,
    startDayHour: 9,
    showAllDayPanel: false,
    dataSource: [{
      text: 'Create Report on Customer Feedback',
      startDate: new Date(2021, 4, 1, 14),
      endDate: new Date(2021, 4, 1, 15),
      priorityId: 0,
    }, {
      text: 'Review Customer Feedback Report',
      startDate: new Date(2021, 4, 9, 9, 30),
      endDate: new Date(2021, 4, 9, 11),
      priorityId: 0,
    }],
    groups: ['priorityId'],
    resources: [{
      fieldExpr: 'priorityId',
      dataSource: [
        {
          text: 'Low Priority',
          id: 0,
          color: '#24ff50',
        }, {
          text: 'High Priority',
          id: 1,
          color: '#ff9747',
        },
      ],
      label: 'Priority',
    }],
    ...additionalProps,
  });
};

const views = [{
  type: 'week',
  groupOrientation: 'vertical',
}, {
  type: 'month',
  groupOrientation: 'vertical',
}, {
  type: 'timelineWeek',
  groupOrientation: 'vertical',
}, {
  type: 'timelineMonth',
  groupOrientation: 'vertical',
}];

test.describe('Scheduler: Layout Customization: Group Panel', () => {
  [false, true].forEach((crossScrollingEnabled) => {
    test(`Group panel customization should work (crossScrollingEnabled: ${crossScrollingEnabled})`, async ({ page }) => {
      await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} .dx-scheduler-group-header { width: 200px;}`);

      await createScheduler(page, {
        views,
        crossScrollingEnabled,
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

      for (const view of views) {
        await scheduler.option('currentView', view.type);

        await testScreenshot(
          page,
          `custom-group-panel-in-${view.type}-cross-scrolling=${crossScrollingEnabled}.png`,
          { element: scheduler.element },
        );
      }
    });
  });
});
