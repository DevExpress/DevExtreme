import type { Page } from '@playwright/test';
import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { insertStylesheetRulesToPage } from '../../../../../helpers/domUtils';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';

const createScheduler = async (
  page: Page,
  additionalProps: Record<string, unknown>,
): Promise<void> => {
  await createWidget(page, 'dxScheduler', {
    timeZone: 'America/Los_Angeles',
    currentDate: new Date(2021, 4, 11),
    height: 500,
    width: 700,
    startDayHour: 9,
    showAllDayPanel: false,
    dataSource: [{
      text: 'Create Report on Customer Feedback',
      startDate: new Date('2021-05-11T22:15:00.000Z'),
      endDate: new Date('2021-05-12T00:30:00.000Z'),
    }, {
      text: 'Review Customer Feedback Report',
      startDate: new Date('2021-05-11T23:15:00.000Z'),
      endDate: new Date('2021-05-12T01:30:00.000Z'),
    }, {
      text: 'Customer Feedback Report Analysis',
      startDate: new Date('2021-05-12T16:30:00.000Z'),
      endDate: new Date('2021-05-12T17:30:00.000Z'),
      recurrenceRule: 'FREQ=WEEKLY',
    }, {
      text: 'Prepare Shipping Cost Analysis Report',
      startDate: new Date('2021-05-12T19:30:00.000Z'),
      endDate: new Date('2021-05-12T20:30:00.000Z'),
    }, {
      text: 'Provide Feedback on Shippers',
      startDate: new Date('2021-05-12T21:15:00.000Z'),
      endDate: new Date('2021-05-12T23:00:00.000Z'),
    }, {
      text: 'Select Preferred Shipper',
      startDate: new Date('2021-05-13T00:30:00.000Z'),
      endDate: new Date('2021-05-13T03:00:00.000Z'),
    }, {
      text: 'Complete Shipper Selection Form',
      startDate: new Date('2021-05-13T15:30:00.000Z'),
      endDate: new Date('2021-05-13T17:00:00.000Z'),
    }, {
      text: 'Upgrade Server Hardware',
      startDate: new Date('2021-05-13T19:00:00.000Z'),
      endDate: new Date('2021-05-13T21:15:00.000Z'),
      recurrenceRule: 'FREQ=WEEKLY',
    }, {
      text: 'Upgrade Personal Computers',
      startDate: new Date('2021-05-13T21:45:00.000Z'),
      endDate: new Date('2021-05-13T23:30:00.000Z'),
    }],
    ...additionalProps,
  });
};

test.describe('Scheduler: Layout Customization: Time Panel', () => {
  [false, true].forEach((crossScrollingEnabled) => {
    ['week', 'agenda'].forEach((view) => {
      test(`Time panel customization should work in ${view} view (crossScrollingEnabled: ${crossScrollingEnabled})`, async ({ page }) => {
        await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} .dx-scheduler-time-panel { width: 150px;}`);

        await createScheduler(page, {
          views: [view],
          currentView: view,
          crossScrollingEnabled,
        });

        await testScreenshot(
          page,
          `custom-time-panel-in-${view}-cross-scrolling=${crossScrollingEnabled}.png`,
          { element: DEFAULT_SELECTOR },
        );
      });
    });
  });
});
