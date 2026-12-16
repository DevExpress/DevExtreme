import type { ViewType } from 'devextreme/ui/scheduler';
import { test } from '../../../../../fixtures';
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
});
