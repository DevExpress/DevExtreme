import type { DxElement } from 'devextreme/core/element';
import { expect, test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import Scheduler from '../../../../../models/scheduler';

interface DateCellTemplateData {
  date: Date;
}

test.describe('Layout:Templates:CellTemplate', () => {
  test('[T1251590] Async dateCellTemplate should be rendered only once', async ({ page }) => {
    await createWidget(page, 'dxScheduler', () => ({
      dataSource: [
        {
          startDate: '2024-01-01T01:00:00',
          endDate: '2024-01-01T02:00:00',
          allDay: true,
        },
      ],
      dateCellTemplate: (_: DateCellTemplateData, __: number, itemElement: DxElement) => {
        // eslint-disable-next-line no-restricted-syntax -- an asynchronous template is the scenario
        setTimeout(() => {
          itemElement.append('TEST');
        }, 0);
      },
      currentDate: '2024-01-01',
      currentView: 'week',
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    const firstTableCell = scheduler.headerPanel.headerCells.nth(0);

    await expect(firstTableCell).toHaveText('TEST');
  });

  test('[T1251590] Async dateCellTemplate should be rendered only once if has reference props (grouping)', async ({ page }) => {
    await createWidget(page, 'dxScheduler', () => ({
      dataSource: [
        {
          startDate: '2024-01-01T01:00:00',
          endDate: '2024-01-01T02:00:00',
          allDay: true,
        },
      ],
      groups: ['groupId'],
      resources: [
        {
          label: 'group',
          fieldExpr: 'groupId',
          dataSource: [
            {
              text: 'A',
              id: 0,
              color: '#00af2c',
            },
          ],
        },
      ],
      dateCellTemplate: (_: DateCellTemplateData, __: number, itemElement: DxElement) => {
        // eslint-disable-next-line no-restricted-syntax -- an asynchronous template is the scenario
        setTimeout(() => {
          itemElement.append('TEST');
        }, 0);
      },
      currentDate: '2024-01-01',
      currentView: 'week',
    }));

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

    const firstTableCell = scheduler.headerPanel.headerCells.nth(0);

    await expect(firstTableCell).toHaveText('TEST');
  });
});
