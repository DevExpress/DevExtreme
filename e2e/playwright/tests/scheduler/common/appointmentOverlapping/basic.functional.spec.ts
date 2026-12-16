import type { Properties } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

const SIMPLE_DATA = [
  {
    text: 'Appointment 1',
    startDate: new Date(2017, 4, 24, 13, 0),
    endDate: new Date(2017, 4, 25, 12, 30),
  },
  {
    text: 'Appointment 2',
    startDate: new Date(2017, 4, 24, 15, 0),
    endDate: new Date(2017, 4, 24, 16, 30),
  },
  {
    text: 'Appointment 3',
    startDate: new Date(2017, 4, 25, 9, 0),
    endDate: new Date(2017, 4, 25, 10, 30),
  },
  {
    text: 'Appointment 4',
    startDate: new Date(2017, 4, 25, 11, 0),
    endDate: new Date(2017, 4, 25, 12, 30),
  },
  {
    text: 'Appointment 5',
    startDate: new Date(2017, 4, 25, 11, 0),
    endDate: new Date(2017, 4, 25, 12, 0),
    allDay: true,
  },
];

const SCHEDULER_DEFAULT_OPTIONS: Properties = {
  views: ['week'],
  width: 940,
  currentView: 'week',
  currentDate: new Date(2017, 4, 25),
  startDayHour: 9,
  height: 900,
};

test.describe('Appointment overlapping in Scheduler', () => {
  test('Multi-day appointment should not overlap other appointments when specific width is set, \'auto\' mode (T864456)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      ...SCHEDULER_DEFAULT_OPTIONS,
      dataSource: SIMPLE_DATA,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment = scheduler.getAppointment('Appointment 1', 1);

    await expect(scheduler.collectors.all).toHaveCount(3);

    await expect(appointment.element).toHaveCSS('height', /^266(\.\d+)?px$/);

    await expect(appointment.element).toHaveCSS('width', /^94(\.\d+)?px$/);
  });
});
