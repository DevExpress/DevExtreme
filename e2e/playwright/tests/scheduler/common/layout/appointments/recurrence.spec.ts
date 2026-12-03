import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import Scheduler from '../../../../../models/scheduler';

test.describe('AppointmentForm screenshot tests', () => {
  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  ['day', 'week', 'workWeek', 'month', 'timelineDay', 'timelineWeek', 'timelineWorkWeek', 'timelineMonth', 'agenda'].forEach((currentView) => {
    [true, false].forEach((rtlEnabled) => {
      test(`Appointment form tests (currentView: ${currentView}, rtlEnabled: ${rtlEnabled})`, async ({ page }) => {
        await createWidget(page, 'dxScheduler', {
          dataSource: [{
            text: 'Long Long Long Long Long Long Long Long Long Description',
            startDate: new Date(2021, 0, 1, 1, 30),
            endDate: new Date(2021, 0, 1, 3, 0),
            recurrenceRule: 'FREQ=DAILY;COUNT=30',
          }],
          currentDate: new Date(2021, 0, 4),
          height: 600,
          currentView,
          rtlEnabled,
        });

        const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

        await testScreenshot(
          page,
          `recurrent-appointment-in-${currentView}_view-and-${rtlEnabled ? 'rtl' : 'non-rtl'}_mode.png`,
          { element: scheduler.element },
        );
      });
    });
  });
});
