import type { DxElement } from 'devextreme/core/element';
import type { ViewType } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import Scheduler from '../../../../../models/scheduler';

interface DataCellTemplateData {
  startDate: Date;
}

interface DateCellTemplateData {
  date: Date;
}

test.describe('Layout:Templates:CellTemplate', () => {
  (['day', 'workWeek', 'month', 'timelineDay', 'timelineWorkWeek', 'timelineMonth'] as const).forEach((currentView) => {
    test(`dataCellTemplate and dateCellTemplate layout should be rendered right in '${currentView}'`, async ({ page }) => {
      await createWidget(page, 'dxScheduler', (view: ViewType) => ({
        dataSource: [],
        views: [view],
        currentView: view,
        currentDate: new Date(2017, 4, 25),
        showAllDayPanel: false,
        dataCellTemplate: (itemData: DataCellTemplateData) => ($('<div />') as any).dxDateBox({
          type: 'time',
          value: itemData.startDate,
        }),
        dateCellTemplate: (itemData: DateCellTemplateData) => ($('<div />') as any).dxTextBox({
          value: new Intl.DateTimeFormat('en-US').format(itemData.date),
        }),
        height: 600,
      }), DEFAULT_SELECTOR, { arg: currentView });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);

      await testScreenshot(
        page,
        `data-cell-template-currentView=${currentView}.png`,
        { element: scheduler.workSpace },
      );
    });
  });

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
