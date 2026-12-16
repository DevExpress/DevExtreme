import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

test.describe('Appointment tooltip with recurrence appointment and custom time zone', () => {
  test('Time in appointment tooltip should has valid value in case with recurrence appointment and custom time zone(T848058)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      dataSource: [{
        text: 'Stand-up meeting',
        startDate: '2017-05-22T15:30:00.000Z',
        endDate: '2017-05-22T15:45:00.000Z',
        recurrenceRule: 'FREQ=DAILY',
        startDateTimeZone: 'America/Los_Angeles',
        endDateTimeZone: 'America/Los_Angeles',
      }],
      views: ['week'],
      currentView: 'week',
      currentDate: new Date(2017, 4, 25),
      startDayHour: 8,
      timeZone: 'America/Los_Angeles',
      height: 600,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointmentCount = await scheduler.appointments.count();

    for (let i = 0; i < appointmentCount; i += 1) {
      await scheduler.getAppointment('Stand-up meeting', i).element.click();
      await expect(scheduler.appointmentTooltip.getListItem('Stand-up meeting').date)
        .toHaveText('8:30 AM - 8:45 AM');
    }
  });

  test('The only one displayed part of recurrence appointment '
    + 'must have correct offset after DST(T1034216)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      timeZone: 'Europe/Moscow',
      startDateTimeZoneExpr: 'TimeZone',
      endDateTimeZoneExpr: 'TimeZone',
      views: ['month', 'week'],
      currentView: 'month',
      currentDate: '2021-12-01',
      dataSource: [
        {
          text: 'apt',
          startDate: '2021-09-01T01:00:00-07:00',
          endDate: '2021-09-01T02:00:00-07:00',
          recurrenceException: '',
          recurrenceRule: 'FREQ=MONTHLY;BYDAY=WE,FR;BYSETPOS=1;UNTIL=20211231T235959Z',
          TimeZone: 'America/Los_Angeles',
        },
      ],
      height: 600,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await scheduler.getAppointment('apt').element.click();
    await expect(scheduler.appointmentTooltip.getListItem('apt').date)
      .toHaveText('December 2 12:00 PM - 1:00 PM');
  });
});
