import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';
import { checkAllDayAppointment, checkRegularAppointment } from '../../helpers/multidayAppointments';

test.describe('Scheduler - Multiday appointments', () => {
  test('it should render all-day and multi-day appointments if allDayPanelMode is "allDay"', async ({ page }) => {
    await createWidget(
      page,
      'dxScheduler',
      {
        width: 900,
        height: 400,
        dataSource: [{
          text: 'allDay',
          startDate: new Date(2021, 2, 22),
          allDay: true,
        }, {
          text: 'multiDay',
          startDate: new Date(2021, 2, 22, 8),
          endDate: new Date(2021, 2, 25, 9, 30),
        }],
        views: ['week', 'month', 'timelineMonth'],
        currentView: 'week',
        currentDate: new Date(2021, 2, 21),
        startDayHour: 8,
        endDayHour: 10,
        allDayPanelMode: 'allDay',
      },
    );

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await expect(scheduler.appointments).toHaveCount(5);

    await checkAllDayAppointment(scheduler, 'allDay', 0, undefined, 117);
    await checkRegularAppointment(scheduler, 'multiDay', 0, 'head', 151);
    await checkRegularAppointment(scheduler, 'multiDay', 1, 'body', 151);
    await checkRegularAppointment(scheduler, 'multiDay', 2, 'body', 151);
    await checkRegularAppointment(scheduler, 'multiDay', 3, 'tail', 113);
  });

  test('it should correctly change allDayPanelOption at runtime', async ({ page }) => {
    await createWidget(
      page,
      'dxScheduler',
      {
        width: 800,
        height: 600,
        dataSource: [
          {
            text: 'allDay',
            startDate: new Date(2021, 2, 22),
            allDay: true,
          },
          {
            text: 'multiDay',
            startDate: new Date(2021, 2, 22, 8),
            endDate: new Date(2021, 2, 25, 9, 30),
          }],
        views: ['week', 'workWeek'],
        currentView: 'week',
        currentDate: new Date(2021, 2, 22),
        maxAppointmentsPerCell: 2,
        startDayHour: 8,
        endDayHour: 12,
      },
    );

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await expect(scheduler.appointments).toHaveCount(2);
    await checkAllDayAppointment(scheduler, 'allDay', 0, undefined, 103);
    await checkAllDayAppointment(scheduler, 'multiDay', 0, undefined, 417);

    await scheduler.option('allDayPanelMode', 'allDay');
    await expect(scheduler.appointments).toHaveCount(5);
    await checkAllDayAppointment(scheduler, 'allDay', 0, undefined, 103);
    await checkRegularAppointment(scheduler, 'multiDay', 0, 'head', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 1, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 2, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 3, 'tail', 113);

    await scheduler.option('allDayPanelMode', 'hidden');
    await expect(scheduler.appointments).toHaveCount(5);
    await expect(scheduler.allDayTableCells).toHaveCount(0);
    await checkRegularAppointment(scheduler, 'allDay', 0, undefined, 303);
    await checkRegularAppointment(scheduler, 'multiDay', 0, 'head', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 1, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 2, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 3, 'tail', 113);

    await scheduler.option('allDayPanelMode', 'allDay');
    await expect(scheduler.appointments).toHaveCount(5);
    await checkAllDayAppointment(scheduler, 'allDay', 0, undefined, 103);
    await checkRegularAppointment(scheduler, 'multiDay', 0, 'head', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 1, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 2, 'body', 303);
    await checkRegularAppointment(scheduler, 'multiDay', 3, 'tail', 113);
    await scheduler.option('allDayPanelMode', 'all');
    await expect(scheduler.appointments).toHaveCount(2);
    await checkAllDayAppointment(scheduler, 'allDay', 0, undefined, 103);
    await checkAllDayAppointment(scheduler, 'multiDay', 0, undefined, 417);
  });
});
