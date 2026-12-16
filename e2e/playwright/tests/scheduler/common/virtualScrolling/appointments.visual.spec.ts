import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import Scheduler from '../../../../models/scheduler';
import { scrollToDate } from '../../helpers/utils';
import { waitForViewportRender } from './utils';

test.describe('Scheduler: Virtual Scrolling', () => {
  test('The appointment should render correctly when scrolling vertically (T1263428)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      height: 500,
      width: 900,
      timeZone: 'Europe/Vienna',
      dateSerializationFormat: 'yyyy-MM-ddTHH:mm:ssxx',
      currentDate: new Date(2024, 10, 11, 20, 54, 23, 361),
      cellDuration: 20,
      firstDayOfWeek: 1,
      startDayHour: 12.0,
      endDayHour: 18.0,
      allDayPanelMode: 'hidden',
      scrolling: {
        mode: 'virtual',
      },
      crossScrollingEnabled: true,
      currentView: 'week',
      textExpr: 'Subject',
      startDateExpr: 'StartDate',
      endDateExpr: 'EndDate',
      views: [{
        type: 'week',
        groupByDate: true,
        startDayHour: 6.0,
        endDayHour: 22.0,
      }],
      dataSource: [{
        Subject: 'Website Re-Design Plan',
        StartDate: new Date('2024-11-11T12:10:00+0100'),
        EndDate: new Date('2024-11-12T21:00:00+0100'),
      }],
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await scrollToDate(page, new Date('2024-11-12T09:00:00+0100'));
    await waitForViewportRender(scheduler);

    await testScreenshot(page, 'T1263428-virtual-scrolling-render-appointment.png', {
      element: scheduler.element,
    });
  });
});
