import type { Page } from '@playwright/test';
import type { Properties } from 'devextreme/ui/scheduler';
import { expect } from '../../../../fixtures';
import type Scheduler from '../../../../models/scheduler';

export const resources = [{
  fieldExpr: 'resourceId',
  allowMultiple: true,
  dataSource: [
    {
      text: 'Resource 0',
      id: 0,
      color: '#20B2AA',
    }, {
      text: 'Resource 1',
      id: 1,
      color: '#87CEEB',
    }, {
      text: 'Resource 2',
      id: 2,
      color: '#228B22',
    }, {
      text: 'Resource 3',
      id: 3,
      color: '#98FB98',
    }, {
      text: 'Resource 4',
      id: 4,
      color: '#2E8B57',
    }, {
      text: 'Resource 5',
      id: 5,
      color: '#66CDAA',
    }, {
      text: 'Resource 6',
      id: 6,
      color: '#008080',
    }, {
      text: 'Resource 7',
      id: 7,
      color: '#00FFFF',
    },
  ],
  label: 'Priority',
}];

export const views = [{
  type: 'day',
  intervalCount: 7,
  endDayHour: 8,
}, {
  type: 'week',
  intervalCount: 10,
  endDayHour: 8,
}, {
  type: 'month',
}, {
  type: 'timelineDay',
  intervalCount: 7,
}, {
  type: 'timelineWeek',
  intervalCount: 3,
}, {
  type: 'timelineMonth',
}] satisfies Properties['views'];

export const verticalViews = views
  .map((view) => ({
    ...view,
    groupOrientation: 'vertical',
  }));
export const horizontalViews = views
  .map((view) => ({
    ...view,
    groupOrientation: 'horizontal',
  }));
export const groupedByDateViews = views
  .map((view) => ({
    ...view,
    groupOrientation: 'horizontal',
    groupByDate: true,
  }));

export const createDataSetForScreenShotTests = (): Record<string, unknown>[] => {
  const result: {
    text: string;
    startDate: Date;
    endDate: Date;
    resourceId: number[];
    allDay?: boolean;
  }[] = [];
  for (let day = 1; day < 31; day += 1) {
    result.push({
      text: '1 appointment',
      startDate: new Date(2021, 0, day, 0),
      endDate: new Date(2021, 0, day, 1),
      resourceId: [0, 1, 2, 3, 4, 5, 6, 7],
    });

    result.push({
      text: '2 appointment',
      startDate: new Date(2021, 0, day, 2),
      endDate: new Date(2021, 0, day, 3),
      resourceId: [0, 1, 2, 3, 4, 5, 6, 7],
    });
  }

  return result;
};

export const scrollConfig = [{
  firstDate: new Date(2021, 0, 7),
  lastDate: new Date(2021, 0, 1),
}, {
  firstDate: new Date(2021, 0, 15),
  lastDate: new Date(2020, 11, 27),
}, {
  firstDate: new Date(2021, 0, 1),
  lastDate: new Date(2020, 11, 27),
}, {
  firstDate: new Date(2021, 0, 7),
  lastDate: new Date(2021, 0, 1),
}, {
  firstDate: new Date(2021, 0, 15),
  lastDate: new Date(2020, 11, 27),
}, {
  firstDate: new Date(2021, 0, 30),
  lastDate: new Date(2021, 0, 1),
}];

export const setZoomLevel = async (page: Page, zoomLevel: number): Promise<void> => page.evaluate(
  (level) => {
    $('body').css('zoom', `${level}%`);
  },
  zoomLevel,
);

// Rendering thousands of appointments blocks the page longer than the default expect timeout, and
// nothing on the page changes before the render ends.
// eslint-disable-next-line no-restricted-syntax
const RENDER_WAIT = { timeout: 20000 };

export const waitForAppointmentsRender = async (scheduler: Scheduler): Promise<void> => {
  await expect(scheduler.appointments.first()).toBeAttached(RENDER_WAIT);
};

export const waitForViewportRender = async (scheduler: Scheduler): Promise<void> => {
  await expect.poll(() => scheduler.workspaceScrollable.evaluate((container) => {
    const {
      left, top, width, height,
    } = container.getBoundingClientRect();

    return document.elementsFromPoint(left + width / 2, top + height / 2)
      .some((element) => element.classList.contains('dx-scheduler-date-table-cell'));
  }), RENDER_WAIT).toBe(true);
};
