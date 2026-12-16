import type { Properties } from 'devextreme/ui/scheduler';
import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { insertStylesheetRulesToPage } from '../../../../helpers/domUtils';
import { testScreenshot } from '../../../../helpers/screenshots';
import Scheduler from '../../../../models/scheduler';

const REDUCE_CELLS_CSS = `
.dx-scheduler-cell-sizes-vertical {
  height: 25px;
}`;
const APPOINTMENTS = [
  {
    startDate: '2023-09-05T00:00:00',
    endDate: '2023-09-05T03:00:00',
    text: '#0 Usual 05 00:00->03:00',
  },
  {
    startDate: '2023-09-05T04:00:00',
    endDate: '2023-09-05T09:00:00',
    text: '#1 Usual 05 05:00->09:00',
  },
  {
    startDate: '2023-09-05T10:30:00',
    endDate: '2023-09-05T16:30:00',
    text: '#2 Usual 05 12:30->16:30',
  },
  {
    startDate: '2023-09-05T17:00:00',
    endDate: '2023-09-05T23:30:00',
    text: '#3 Usual 05 18:00->22:00',
  },
  {
    startDate: '2023-09-05T00:00:00',
    endDate: '2023-09-05T00:00:00',
    text: '#4 All-day 05',
    allDay: true,
  },
];

const getScreenshotName = (
  viewType: string,
  offset: number,
  startDayHour: number,
  endDayHour: number,
): string => `view_markup_virtual-scrolling_${viewType}_offset-${offset}_start-${startDayHour}_end-${endDayHour}.png`;

const LONG_VIEW_OFFSETS = [0, 735, 1440, -735, -1440];
const DAY_VIEW_OFFSETS = [0, -735, 735];

test.describe('Offset: Markup virtual scrolling', () => {
  ([
    { views: [{ type: 'week', cellDuration: 60 }], currentDate: '2023-09-07', offsets: LONG_VIEW_OFFSETS },
    { views: [{ type: 'month' }], currentDate: '2023-09-07', offsets: LONG_VIEW_OFFSETS },
    { views: [{ type: 'timelineMonth' }], currentDate: '2023-09-07', offsets: LONG_VIEW_OFFSETS },
    { views: [{ type: 'day', cellDuration: 60 }], currentDate: '2023-09-05', offsets: DAY_VIEW_OFFSETS },
    { views: [{ type: 'timelineDay', cellDuration: 240 }], currentDate: '2023-09-05', offsets: DAY_VIEW_OFFSETS },
  ] satisfies (Properties & { offsets: number[] })[]).forEach(({ views, currentDate, offsets }) => {
    offsets.forEach((offset) => {
      [
        { startDayHour: 0, endDayHour: 24 },
        { startDayHour: 9, endDayHour: 17 },
      ].forEach(({ startDayHour, endDayHour }) => {
        test(`
Appointments and workspaces with virtual scrolling render (
view: ${views[0].type}
offset: ${offset},
start: ${startDayHour},
end: ${endDayHour},
)`, async ({ page }) => {
          await insertStylesheetRulesToPage(page, REDUCE_CELLS_CSS);
          await createWidget(page, 'dxScheduler', {
            currentDate,
            height: 800,
            scrolling: { mode: 'virtual' },
            maxAppointmentsPerCell: 'unlimited',
            dataSource: APPOINTMENTS,
            views,
            currentView: views[0].type,
            offset,
            startDayHour,
            endDayHour,
          });

          const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

          await testScreenshot(
            page,
            getScreenshotName(views[0].type, offset, startDayHour, endDayHour),
            { element: scheduler.workSpace },
          );
        });
      });
    });
  });
});
