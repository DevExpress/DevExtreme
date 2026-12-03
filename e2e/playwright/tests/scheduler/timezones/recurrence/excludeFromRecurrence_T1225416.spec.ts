import type { Appointment, DayOfWeek } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { generateOptionMatrix } from '../../../../helpers/generateOptionMatrix';
import type { MachineTimezone } from '../../../../helpers/timezones';
import { getTimezoneTest, MACHINE_TIMEZONES } from '../../../../helpers/timezones';
import Scheduler from '../../../../models/scheduler';

const MS_IN_MINUTE = 60000;
const MS_IN_HOUR = MS_IN_MINUTE * 60;
const APPOINTMENT_TEXT = 'TEST_APPT';

const getAppointments = (
  startDate: Date,
  currentView: string,
): Appointment[] => [
  {
    startDate,
    endDate: new Date(startDate.getTime() + MS_IN_HOUR),
    text: APPOINTMENT_TEXT,
    recurrenceRule: currentView === 'week' ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=FR',
  },
];

const getFirstDayOfWeek = (currentView: string): DayOfWeek => (currentView === 'week' ? 4 : 0);
const getAppointmentsCount = (currentView: string): number => (currentView === 'week' ? 7 : 6);

test.describe('Scheduler exclude from recurrence', () => {
  generateOptionMatrix({
    timeZone: [undefined, 'America/New_York'],
    currentView: ['week', 'month'],
    location: [
      [MACHINE_TIMEZONES.EuropeBerlin, 'summer', '2024-03-31', new Date('2024-01-01T12:00:00Z')],
      [MACHINE_TIMEZONES.EuropeBerlin, 'winter', '2024-10-27', new Date('2024-01-01T12:00:00Z')],
      [MACHINE_TIMEZONES.AmericaLosAngeles, 'summer', '2024-03-10', new Date('2024-01-01T12:00:00Z')],
      [MACHINE_TIMEZONES.AmericaLosAngeles, 'winter', '2024-11-03', new Date('2024-01-01T12:00:00Z')],
    ] as [MachineTimezone, string, string, Date][],
  }).forEach(({
    timeZone,
    currentView,
    location: [machineTimezone, caseName, currentDate, startDate],
  }) => {
    const dataSource = getAppointments(startDate, currentView);
    const firstDayOfWeek = getFirstDayOfWeek(currentView);
    const appointmentsCount = getAppointmentsCount(currentView);

    getTimezoneTest(machineTimezone)(
      `Should correctly exclude appointment from recurrence (${currentView}, ${timeZone}, ${machineTimezone}, ${caseName})`,
      async ({ page }) => {
        await createWidget(page, 'dxScheduler', {
          timeZone,
          dataSource,
          currentDate,
          currentView,
          firstDayOfWeek,
          recurrenceEditMode: 'occurrence',
        });

        const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

        await expect(scheduler.appointments).toHaveCount(appointmentsCount);

        for (let idx = 0; idx < appointmentsCount; idx += 1) {
          await scheduler.getAppointment(APPOINTMENT_TEXT, 0).element.click();
          await scheduler.appointmentTooltip.deleteButton.click();

          await expect(scheduler.appointments).toHaveCount(appointmentsCount - (idx + 1));
        }

        await expect(scheduler.appointments).toHaveCount(0);
      },
    );
  });
});
