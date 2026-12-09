import type { AppointmentTemplateData, ViewType } from 'devextreme/ui/scheduler';
import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import Scheduler from '../../../../../models/scheduler';

test.describe('Layout:Templates:appointmentTemplate', () => {
  (['day', 'workWeek', 'month', 'timelineDay', 'timelineWorkWeek', 'agenda'] as const).forEach((currentView) => {
    test(`appointmentTemplate layout should be rendered right in '${currentView}'`, async ({ page }) => {
      await createWidget(page, 'dxScheduler', (view: ViewType) => ({
        dataSource: [{
          startDate: new Date(2017, 4, 21, 0, 30),
          endDate: new Date(2017, 4, 21, 2, 30),
        }, {
          startDate: new Date(2017, 4, 22, 0, 30),
          endDate: new Date(2017, 4, 22, 2, 30),
        }, {
          startDate: new Date(2017, 4, 23, 0, 30),
          endDate: new Date(2017, 4, 23, 2, 30),
        }, {
          startDate: new Date(2017, 4, 24, 0, 30),
          endDate: new Date(2017, 4, 24, 2, 30),
        }, {
          startDate: new Date(2017, 4, 25, 0, 30),
          endDate: new Date(2017, 4, 25, 2, 30),
        }, {
          startDate: new Date(2017, 4, 26, 0, 30),
          endDate: new Date(2017, 4, 26, 2, 30),
        }, {
          startDate: new Date(2017, 4, 27, 0, 30),
          endDate: new Date(2017, 4, 27, 2, 30),
        }],
        views: [view],
        currentView: view,
        currentDate: new Date(2017, 4, 25),
        appointmentTemplate: (appointment: AppointmentTemplateData) => {
          const result = $('<div  style=\'display: flex; flex-wrap: wrap;\' />');

          const startDateBox = ($('<div />') as any).dxDateBox({
            type: 'datetime',
            value: appointment.appointmentData.startDate,
          });

          const endDateBox = ($('<div />') as any).dxDateBox({
            type: 'datetime',
            value: appointment.appointmentData.endDate,
          });

          result.append(startDateBox, endDateBox);

          return result;
        },
        height: 600,
      }), DEFAULT_SELECTOR, { arg: currentView });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

      await testScreenshot(
        page,
        `appointment-template-currentView=${currentView}.png`,
        { element: scheduler.workSpace },
      );
    });
  });
});
