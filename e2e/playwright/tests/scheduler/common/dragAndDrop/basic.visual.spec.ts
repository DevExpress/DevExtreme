import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { dragToElement } from '../../../../helpers/dragUtils';
import { testScreenshot } from '../../../../helpers/screenshots';
import { getThemeName } from '../../../../helpers/themeUtils';
import Scheduler from '../../../../models/scheduler';
import { dataSource } from './init/widget.data';
import createScheduler from './init/widget.setup';

test.describe('Drag-and-drop appointments in the Scheduler basic views', () => {
  test('Drag-n-drop in the "month" view', async ({ page, theme }) => {
    await createScheduler(page, {
      views: ['month'],
      currentView: 'month',
      dataSource,
      height: 834,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const draggableAppointment = scheduler.getAppointment('Brochure Design Review');

    await dragToElement(page, draggableAppointment.element, scheduler.getDateTableCell(0, 4));
    await expect(draggableAppointment.element)
      .toHaveCSS('height', getThemeName(theme) === 'fluent-next' ? '23.75px' : '23.8281px');
    await expect(draggableAppointment.date).toHaveText('9:00 AM - 9:30 AM');
  });

  test('Drag-n-drop the appointment to the left column to the cell that has the same time', async ({ page }) => {
    await createScheduler(page, {
      timeZone: 'Etc/GMT',
      dataSource: [{
        text: 'Test appointment',
        startDate: new Date('2022-09-08T10:00:00.000Z'),
        endDate: new Date('2022-09-08T10:30:00.000Z'),
      }],
      views: ['week'],
      currentView: 'week',
      currentDate: new Date('2022-09-09T10:00:00.000Z'),
      startDayHour: 9,
      width: 600,
      height: 600,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const draggableAppointment = scheduler.getAppointment('Test appointment');

    await dragToElement(
      page,
      draggableAppointment.element,
      scheduler.getDateTableCell(2, 2),
    );

    await testScreenshot(page, 'drag-n-drop-appointment-to-left-column.png', { element: scheduler.workSpace });
  });
});
