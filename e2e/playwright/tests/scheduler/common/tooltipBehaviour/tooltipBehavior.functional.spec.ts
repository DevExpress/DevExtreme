import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import Scheduler from '../../../../models/scheduler';
import dataSource from './init/widget.data';
import { createScheduler, scroll } from './init/widget.setup';

test.describe('Appointment tooltip behavior during scrolling in the Scheduler (T755449)', () => {
  test.describe(() => {
    test.use({ browserSize: [600, 450] });

    test('The tooltip of collector should not scroll page and immediately hide', async ({ page }) => {
      await createScheduler(page, {
        views: [{
          type: 'week',
          name: 'week',
          maxAppointmentsPerCell: '0',
        }],
        currentDate: new Date(2017, 4, 25),
        startDayHour: 9,
        currentView: 'week',
        dataSource: [{
          text: 'A',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'B',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'C',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'D',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'E',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'F',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }, {
          text: 'G',
          startDate: new Date(2017, 4, 22, 9, 30),
          endDate: new Date(2017, 4, 22, 11, 30),
        }],
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

      await scheduler.collectors.find('7').click();

      await scheduler.appointmentTooltip.expectVisible(true);
    });
  });

  test.describe(() => {
    test.use({ browserSize: [600, 400] });

    test('The tooltip should not hide after automatic scrolling during an appointment click', async ({ page }) => {
      await createScheduler(page, {
        views: ['week'],
        currentView: 'week',
        dataSource,
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const appointment = scheduler.getAppointment('Brochure Design Review');

      await appointment.element.click();
      await scheduler.appointmentTooltip.expectVisible(true);
    });

    test('The tooltip should hide after manually scrolling in the browser', async ({ page }) => {
      await createScheduler(page, {
        views: ['week'],
        currentView: 'week',
        dataSource,
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const appointment = scheduler.getAppointment('Brochure Design Review');

      await appointment.element.click();
      await scheduler.appointmentTooltip.expectVisible(true);
      await scroll(page, 0, 100);
      await scheduler.appointmentTooltip.expectVisible(false);
    });
  });
});
