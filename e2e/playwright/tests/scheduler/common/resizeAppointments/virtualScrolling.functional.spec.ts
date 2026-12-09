import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { dragToOffset } from '../../../../helpers/dragUtils';
import Scheduler from '../../../../models/scheduler';
import dataSource from './init/widget.data';
import createScheduler from './init/widget.setup';

test.describe('Resize appointments with virtual scrolling', () => {
  test('T1325041: Appointment resize works with virtual scrolling enabled', async ({ page }) => {
    await createScheduler(page, {
      views: [{
        type: 'timelineWorkWeek',
        groupOrientation: 'vertical',
      }],
      currentView: 'timelineWorkWeek',
      dataSource,
      groups: ['resourceId'],
      scrolling: { mode: 'virtual' },
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const resizableAppointment = scheduler.getAppointment('Brochure Design Review');

    await dragToOffset(page, resizableAppointment.resizableHandle.right, 400, 0);
    await expect(resizableAppointment.element).toHaveCSS('width', '800px');
    await expect(resizableAppointment.date).toHaveText('10:00 AM - 12:00 PM');
  });
});
