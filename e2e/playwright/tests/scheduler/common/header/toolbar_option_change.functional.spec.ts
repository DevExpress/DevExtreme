import type { Page } from '@playwright/test';
import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

const createScheduler = async (page: Page): Promise<void> => createWidget(page, 'dxScheduler', {
  views: ['day', 'week'],
  currentView: 'day',
  currentDate: new Date(2021, 3, 27),
  height: 200,
  width: 500,
});

test.describe('Scheduler: Toolbar options change', () => {
  test.beforeEach(async ({ page }) => {
    await createScheduler(page);
  });

  test('Scheduler should hide and show toolbar', async ({ page }) => {
    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    await scheduler.option('toolbar.visible', false);
    await scheduler.toolbar.expectInvisible();
    await scheduler.option('toolbar.visible', true);
    await scheduler.toolbar.expectInvisible(false);
  });
});
