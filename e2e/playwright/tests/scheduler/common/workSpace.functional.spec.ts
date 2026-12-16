import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { hasHorizontalScroll, insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { dragToElement } from '../../../helpers/dragUtils';
import Scheduler from '../../../models/scheduler';

const FIXED_PARENT_CONTAINER_SIZE = `
#parentContainer {
  width: 400px;
  height: 500px;
}

${DEFAULT_SELECTOR} {
  height: 100%;
}
`;

const createScheduler = async (page: Page, options = {}): Promise<void> => {
  await createWidget(page, 'dxScheduler', {
    ...options,
    dataSource: [],
    startDayHour: 9,
    height: 600,
  });
};

const getResourcesDataSource = (count: number): { id: number; name: string }[] => new Array(count)
  .fill(null)
  .map((_, idx) => ({
    id: idx,
    name: idx.toString(),
  }));

test.describe('Scheduler: Workspace', () => {
  test('Vertical selection between two workspace cells should focus cells between them (T804954)', async ({ page }) => {
    await createScheduler(page, {
      views: [{ name: '2 Days', type: 'day', intervalCount: 2 }],
      currentDate: new Date(2015, 1, 9),
      currentView: 'day',
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await dragToElement(page, scheduler.getDateTableCell(0, 0), scheduler.getDateTableCell(3, 0));
    await expect(scheduler.getSelectedCells()).toHaveCount(4);
  });

  test('Horizontal selection between two workspace cells should focus cells between them', async ({ page }) => {
    await createScheduler(page, {
      views: ['timelineWeek'],
      currentDate: new Date(2015, 1, 9),
      currentView: 'timelineWeek',
      groups: ['roomId'],
      resources: [{
        fieldExpr: 'roomId',
        label: 'Room',
        dataSource: [{
          text: '1', id: 1,
        }, {
          text: '2', id: 2,
        }],
      }],
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await dragToElement(page, scheduler.getDateTableCell(0, 0), scheduler.getDateTableCell(0, 3));
    await expect(scheduler.getSelectedCells()).toHaveCount(4);
  });

  test('Vertical grouping should work correctly when there is one group', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      views: [{
        type: 'week',
        groupOrientation: 'vertical',
      }],
      currentView: 'week',
      dataSource: [],
      groups: ['priorityId'],
      resources: [{
        // @ts-expect-error private option
        field: 'priorityId',
        dataSource: [{ id: 1, color: 'black' }],
      }],
      height: 600,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await expect(scheduler.dateTableCells).toHaveCount(336);
  });

  test('All day panel should be hidden when allDayPanelMode=hidden by initializing scheduler', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      currentDate: new Date(2021, 2, 28),
      currentView: 'day',
      allDayPanelMode: 'hidden',
      dataSource: [{
        text: 'Book Flights to San Fran for Sales Trip',
        startDate: new Date('2021-03-28T17:00:00.000Z'),
        endDate: new Date('2021-03-28T18:00:00.000Z'),
        allDay: true,
      }, {
        text: 'Customer Workshop',
        startDate: new Date('2021-03-29T17:30:00.000Z'),
        endDate: new Date('2021-04-03T19:00:00.000Z'),
      }],
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await expect(scheduler.allDayTitle).toHaveCount(0);

    await expect(scheduler.allDayRow).toHaveCount(0);
  });

  [
    'day',
    'week',
    'workWeek',
    'month',
  ].forEach((viewName) => {
    test(`[T1225772]: should not have the horizontal scroll in horizontal views when the crossScrollingEnabled: true (view:${viewName})`, async ({ page }) => {
      await createWidget(page, 'dxScheduler', {
        dataSource: [],
        currentView: viewName,
        currentDate: '2024-01-01T00:00:00',
        crossScrollingEnabled: true,
        height: 300,
      });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

      await expect
        .poll(() => hasHorizontalScroll(scheduler.workspaceScrollable), { message: 'workspace has the horizontal scrollbar' })
        .toBe(false);
    });
  });

  // NOTE: Moved "as is" from the QUnit integration.resources.tests (see history)
  test('[T716993]: should has horizontal scrollbar with multiple resources and fixed height container', async ({ page }) => {
    const resourcesDataSource = getResourcesDataSource(10);

    await insertStylesheetRulesToPage(page, FIXED_PARENT_CONTAINER_SIZE);
    await createWidget(page, 'dxScheduler', {
      dataSource: [],
      groups: ['id'],
      resources: [{
        dataSource: resourcesDataSource,
        displayExpr: 'name',
        valueExpr: 'id',
        fieldExpr: 'id',
        allowMultiple: false,
      }],
      crossScrollingEnabled: true,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await expect
      .poll(() => hasHorizontalScroll(scheduler.workspaceScrollable), { message: 'workspace hasn\'t the horizontal scrollbar' })
      .toBe(true);
  });
});
