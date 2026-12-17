import type { AppointmentDeletingEvent, Properties } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

type TargetedAppointmentDeletingEvent = AppointmentDeletingEvent & {
  readonly targetedAppointmentData: { startDate: Date };
};

test.describe('Scheduler API - deleteRecurrence', () => {
  test('should delete recurrent appointment if mode is "series"', async ({ page }) => {
    await createWidget(page, 'dxScheduler', (): Properties => ({
      width: 800,
      height: 600,
      views: [{
        type: 'day',
        intervalCount: 3,
      }],
      currentView: 'day',
      currentDate: new Date(2022, 3, 12),
      startDayHour: 8,
      endDayHour: 13,
      // @ts-expect-error the public AppointmentDeletingEvent has no targetedAppointmentData
      onAppointmentDeleting: (e: TargetedAppointmentDeletingEvent) => {
        e.component.deleteRecurrence(
          e.appointmentData,
          e.targetedAppointmentData.startDate,
          'series',
        );

        e.cancel = true;
      },
      dataSource: [{
        text: 'test-appt',
        startDate: new Date(2022, 3, 12, 8),
        endDate: new Date(2022, 3, 12, 9),
        apptColor: 1,
        recurrenceRule: 'FREQ=DAILY;COUNT=4',
      }],
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment = scheduler.getAppointment('test-appt');
    const { appointmentTooltip } = scheduler;

    await appointment.element.click();
    await expect(appointmentTooltip.anyElement.first()).toBeAttached();
    await appointmentTooltip.deleteButton.click();
    await expect(scheduler.appointments).toHaveCount(0);
  });

  test('should show delete recurrence dialog if mode is "dialog"', async ({ page }) => {
    await createWidget(page, 'dxScheduler', (): Properties => ({
      width: 800,
      height: 600,
      views: [{
        type: 'day',
        intervalCount: 3,
      }],
      currentView: 'day',
      currentDate: new Date(2022, 3, 12),
      startDayHour: 8,
      endDayHour: 13,
      // @ts-expect-error the public AppointmentDeletingEvent has no targetedAppointmentData
      onAppointmentDeleting: (e: TargetedAppointmentDeletingEvent) => {
        e.component.deleteRecurrence(
          e.appointmentData,
          e.targetedAppointmentData.startDate,
          'dialog',
        );

        e.cancel = true;
      },
      dataSource: [{
        text: 'test-appt',
        startDate: new Date(2022, 3, 12, 8),
        endDate: new Date(2022, 3, 12, 9),
        apptColor: 1,
        recurrenceRule: 'FREQ=DAILY;COUNT=4',
      }],
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment = scheduler.getAppointment('test-appt');
    const { appointmentTooltip } = scheduler;
    const deleteRecurrenceDialog = scheduler.getDeleteRecurrenceDialog();

    await appointment.element.click();
    await appointmentTooltip.expectVisible();
    await expect(appointmentTooltip.deleteButton).toBeVisible();
    await appointmentTooltip.deleteButton.click();
    await expect(deleteRecurrenceDialog.appointment).toBeVisible();
    await expect(scheduler.appointments).toHaveCount(3);
    await deleteRecurrenceDialog.appointment.click();
    await expect(scheduler.appointments).toHaveCount(2);
  });
});
