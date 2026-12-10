import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import Button from '../../../models/button';
import { classMatcher } from '../../../models/internal/classMatcher';
import Scheduler from '../../../models/scheduler';

const CELL_STATE_CLASS = {
  hover: 'dx-state-hover',
  active: 'dx-state-active',
};

const hideShow = (page: Page, container: string): Promise<void> => page.evaluate((selector) => {
  const instance = ($(selector) as any).dxScheduler('instance');
  instance.option('visible', !instance.option('visible'));
}, container);

const resize = (page: Page, container: string): Promise<void> => page.evaluate((selector) => {
  const instance = ($(selector) as any).dxScheduler('instance');
  // eslint-disable-next-line no-underscore-dangle
  instance._dimensionChanged();
  // eslint-disable-next-line no-underscore-dangle
  instance._workSpace._dimensionChanged();
}, container);

test.describe('Scheduler: Workspace', () => {
  test('Hidden scheduler should not resize', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      dataSource: [
        {
          text: 'Google AdWords Strategy',
          ownerId: [2],
          startDate: new Date('2021-02-01T16:00:00.000Z'),
          endDate: new Date('2021-02-01T17:30:00.000Z'),
          priority: 1,
        },
      ],
      resources: [
        {
          fieldExpr: 'priority',
          dataSource: [
            {
              text: 'Priority 1',
              id: 1,
              color: '#1e90ff',
            },
          ],
          label: 'Priority',
        },
      ],
      groups: ['priority'],
      views: [
        {
          type: 'timelineMonth',
          groupOrientation: 'vertical',
        },
      ],
      crossScrollingEnabled: true,
      currentView: 'timelineMonth',
      currentDate: new Date(2021, 1, 1),
      height: 400,
    });

    await hideShow(page, DEFAULT_SELECTOR);
    await resize(page, DEFAULT_SELECTOR);
    await hideShow(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'scheduler-after-hiding-and-resizing.png');
  });

  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  test('Month workspace should be scrollable to the last row (T1203250)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      views: ['month'],
      currentView: 'month',
      currentDate: new Date(2019, 4, 1),
      height: 250,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await scheduler.scrollTo(new Date(2019, 5, 8, 0, 0));

    await testScreenshot(page, 'scrollable-month-workspace.png', { element: scheduler.workSpace });
  });

  // visual: generic.light
  // visual: generic.dark
  // visual: fluent.blue.light
  // visual: fluent.blue.dark
  // visual: fluent.saas.light
  // visual: fluent.saas.dark
  // visual: material.blue.light
  // visual: material.blue.dark
  test('Check cell hover state', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      views: ['week'],
      currentView: 'week',
      currentDate: new Date(2019, 4, 1),
      height: 500,
    });

    // arrange
    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const firstDateTableCell = scheduler.getDateTableCell(0, 0);

    // act
    await firstDateTableCell.hover();
    await expect(firstDateTableCell).toHaveClass(classMatcher(CELL_STATE_CLASS.hover));

    // assert
    await testScreenshot(page, 'scheduler-week-cell-hover-state.png', { element: scheduler.workSpace });

    await scheduler.getDateTableCell(0, 1).hover();
    await expect(scheduler.getDateTableCell(0, 1))
      .toHaveClass(classMatcher(CELL_STATE_CLASS.hover));
  });

  test('Check cell active state', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      views: ['week'],
      currentView: 'week',
      currentDate: new Date(2019, 4, 1),
      height: 500,
    });

    // arrange
    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const firstDateTableCell = scheduler.getDateTableCell(0, 0);

    // act
    await firstDateTableCell.hover();
    await expect(firstDateTableCell).toHaveClass(classMatcher(CELL_STATE_CLASS.hover));
    await firstDateTableCell.dispatchEvent('mousedown');
    await expect(firstDateTableCell).toHaveClass(classMatcher(CELL_STATE_CLASS.active));

    // assert
    await testScreenshot(page, 'scheduler-week-cell-active-state.png', { element: scheduler.workSpace });

    await firstDateTableCell.dispatchEvent('mouseup');
    await expect(firstDateTableCell).not.toHaveClass(classMatcher(CELL_STATE_CLASS.active));
    await scheduler.getDateTableCell(0, 1).hover();
    await expect(scheduler.getDateTableCell(0, 1))
      .toHaveClass(classMatcher(CELL_STATE_CLASS.hover));
  });

  test('Scheduler appointments should change color on update resources', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      timeZone: 'America/Los_Angeles',
      dataSource: [{
        text: 'Website Re-Design Plan',
        startDate: new Date('2021-03-29T16:30:00.000Z'),
        endDate: new Date('2021-03-29T18:30:00.000Z'),
        resource: 1,
      }],
      views: ['week', 'month'],
      currentView: 'week',
      currentDate: new Date(2021, 2, 28),
      startDayHour: 9,
      height: 730,
      resources: [{
        fieldExpr: 'resource',
        dataSource: [{ id: 1, text: 'res 1', color: 'red' }],
      }],
    }, '#otherContainer');
    await createWidget(page, 'dxButton', () => ({
      text: 'Change resources',
      onClick() {
        const schedulerWidget = ($('#otherContainer') as any).dxScheduler('instance');
        schedulerWidget.option('resources', [{
          fieldExpr: 'resource',
          dataSource: [{ id: 1, text: 'new res 1', color: 'pink' }],
        }]);
        schedulerWidget.getDataSource().reload();
      },
    }), DEFAULT_SELECTOR);

    const button = new Button(page, DEFAULT_SELECTOR);
    const scheduler = new Scheduler(page, '#otherContainer');

    await button.element.click();

    await testScreenshot(page, 'scheduler-appointments-should-update-color.png', { element: scheduler.workSpace });
  });
});
