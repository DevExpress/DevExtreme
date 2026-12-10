import { expect, test } from '../../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../../helpers/const';
import { createWidget } from '../../../../../../helpers/createWidget';
import Scheduler from '../../../../../../models/scheduler';

test.describe('Scheduler: Resources layout', () => {
  // visual: generic.light
  // visual: fluent.blue.light
  // visual: material.blue.light
  test('Scheduler should have correct height in month view (T927862)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      dataSource: [],
      views: ['month'],
      currentView: 'month',
      height: 800,
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    const getBottom = (element: Element): number => element.getBoundingClientRect().bottom;

    await expect.poll(async () => {
      const [dataTableBottom, workspaceBottom] = await Promise.all([
        scheduler.dateTable.evaluate(getBottom),
        scheduler.workspaceScrollable.evaluate(getBottom),
      ]);

      return dataTableBottom - workspaceBottom;
    }).toBe(0);
  });
});
