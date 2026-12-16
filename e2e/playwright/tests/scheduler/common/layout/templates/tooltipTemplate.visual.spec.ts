import type { AppointmentTooltipTemplateData } from 'devextreme/ui/scheduler';
import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import Scheduler from '../../../../../models/scheduler';

test.describe('Layout:Templates:appointmentTooltipTemplate', () => {
  test('appointmentTooltipTemplate layout should be rendered right', async ({ page }) => {
    await createWidget(page, 'dxScheduler', () => ({
      dataSource: [{
        startDate: new Date(2017, 4, 25, 0, 30),
        endDate: new Date(2017, 4, 25, 2, 30),
      }],
      views: ['workWeek'],
      currentView: 'workWeek',
      currentDate: new Date(2017, 4, 25),
      appointmentTooltipTemplate: (appointment: AppointmentTooltipTemplateData) => {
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
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await scheduler.getAppointmentByIndex().element.click();

    await testScreenshot(
      page,
      'appointment-tooltip-template.png',
      { element: scheduler.element },
    );
  });
});
