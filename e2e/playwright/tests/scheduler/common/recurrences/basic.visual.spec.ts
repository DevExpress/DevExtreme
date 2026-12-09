import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { dragToElement } from '../../../../helpers/dragUtils';
import { testScreenshot } from '../../../../helpers/screenshots';
import Scheduler from '../../../../models/scheduler';
import dataSource from './init/widget.data';
import createScheduler from './init/widget.setup';

// the drop cell is resolved 10px below the top edge of the dragged appointment,
// a grab at the vertical center leaves that point above the all-day panel
const DRAG_OFFSET_Y = 15;

test.describe('Rendering of the recurrence appointments in  Scheduler ', () => {
  test('Drag-n-drop recurrence appointment between dateTable and allDay panel', async ({ page }) => {
    await createScheduler(page, {
      dataSource,
      startDayHour: 1,
      recurrenceEditMode: 'series',
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const draggableAppointment = scheduler.getAppointment('Simple recurrence appointment');

    await testScreenshot(page, 'basic-recurrence-appointment-init.png');

    await dragToElement(
      page,
      draggableAppointment.element,
      scheduler.getAllDayTableCell(0),
      { offsetY: DRAG_OFFSET_Y },
    );

    await expect(scheduler.appointments).toHaveCount(7);

    await testScreenshot(page, 'basic-recurrence-appointment-after-drag.png');
  });
});
