import type { AppointmentDeletingEvent } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

type TargetedAppointmentDeletingEvent = AppointmentDeletingEvent & {
  readonly targetedAppointmentData: { startDate: Date };
};

test.describe('Scheduler API - deleteRecurrence', () => {
  test('should delete recurrent appointment if mode is "series"', async ({ page }) => {
    await createWidget(page, 'dxScheduler', () => ({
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
    await createWidget(page, 'dxScheduler', () => ({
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
    // Two recurrence dialogs open: deleteRecurrence() in the handler opens one, and the scheduler
    // then opens its own despite e.cancel. The button of the first lies under the second.
    // eslint-disable-next-line no-restricted-syntax
    await deleteRecurrenceDialog.appointment.click({ force: true });
    await expect(scheduler.appointments).toHaveCount(2);
  });
});
