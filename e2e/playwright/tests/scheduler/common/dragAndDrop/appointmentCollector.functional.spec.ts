import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { dragToElement, dragToOffset } from '../../../../helpers/dragUtils';
import Scheduler from '../../../../models/scheduler';
import { appointmentCollectorData } from './init/widget.data';
import createScheduler from './init/widget.setup';

test.describe('Drag-and-drop behaviour for the appointment tooltip', () => {
  test('Drag-n-drop between a scheduler table cell and the appointment tooltip', async ({ page }) => {
    await createScheduler(page, {
      views: ['week'],
      currentView: 'week',
      dataSource: appointmentCollectorData,
      maxAppointmentsPerCell: 2,
      width: 1000,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment = scheduler.getAppointment('Approve Personal Computer Upgrade Plan');
    const collector = scheduler.collectors.find('2');
    const { appointmentTooltip } = scheduler;
    const appointmentTooltipItem = appointmentTooltip.getListItem('Approve Personal Computer Upgrade Plan');

    await collector.click();

    await appointmentTooltip.expectVisible();
    await dragToElement(page, appointmentTooltipItem.element, scheduler.getDateTableCell(2, 5));
    await expect(appointmentTooltipItem.element).not.toBeAttached();
    await expect(appointment.element).toBeAttached();
    await expect(appointment.element).toHaveCSS('height', '76px');
    await expect(appointment.date).toHaveText('9:30 AM - 10:30 AM');
    await dragToElement(page, appointment.element, scheduler.getDateTableCell(3, 2));

    await collector.click();

    await appointmentTooltip.expectVisible();
    await expect(appointment.element).not.toBeAttached();
  });

  test('Drag-n-drop in the same table cell', async ({ page }) => {
    await createScheduler(page, {
      views: ['week'],
      currentView: 'week',
      dataSource: appointmentCollectorData,
      maxAppointmentsPerCell: 2,
      width: 1000,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const collector = scheduler.collectors.find('2');
    const { appointmentTooltip } = scheduler;
    const appointmentTooltipItem = appointmentTooltip.getListItem('Approve Personal Computer Upgrade Plan');

    await collector.click();

    await appointmentTooltip.expectVisible();
    await dragToOffset(page, appointmentTooltipItem.element, 0, -90);

    await collector.click();

    await appointmentTooltip.expectVisible();
    await expect(appointmentTooltipItem.element).toBeAttached();
  });

  test('Disabled appointment should not be dragged from the appointment tooltip with a custom disabledExpr', async ({ page }) => {
    const lockedTitle = 'Approve Personal Computer Upgrade Plan';

    await createScheduler(page, {
      views: ['week'],
      currentView: 'week',
      dataSource: appointmentCollectorData.map((appointment) => ({
        ...appointment,
        locked: appointment.text === lockedTitle,
      })),
      disabledExpr: 'locked',
      maxAppointmentsPerCell: 2,
      width: 1000,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const appointment = scheduler.getAppointment(lockedTitle);
    const collector = scheduler.collectors.find('2');
    const { appointmentTooltip } = scheduler;
    const appointmentTooltipItem = appointmentTooltip.getListItem(lockedTitle);

    await collector.click();

    await appointmentTooltip.expectVisible();
    await dragToElement(page, appointmentTooltipItem.element, scheduler.getDateTableCell(2, 5));

    await expect(appointment.element).not.toBeAttached();

    await collector.click();

    await appointmentTooltip.expectVisible();
    await expect(appointmentTooltipItem.element).toBeAttached();
  });
});
