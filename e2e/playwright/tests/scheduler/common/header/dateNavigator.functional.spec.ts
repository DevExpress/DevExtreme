import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Scheduler from '../../../../models/scheduler';

test.describe('Date navigator', () => {
  [{
    agendaDuration: 20,
    result: '11-30 May 2021',
  }, {
    agendaDuration: 40,
    result: '11 May-19 Jun 2021',
  }].forEach(({ agendaDuration, result }) => {
    test(`Caption of date navigator should be valid after change view to Agenda with agendaDuration=${agendaDuration}`, async ({ page }) => {
      await createWidget(page, 'dxScheduler', {
        dataSource: [],
        views: [{
          type: 'agenda',
          agendaDuration,
        }, 'month'],
        currentView: 'month',
        currentDate: new Date(2021, 4, 11),
        height: 600,
      });

      const { toolbar } = new Scheduler(page, DEFAULT_SELECTOR);

      await toolbar.viewSwitcher.getButton('Month').element.click();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');

      await expect(toolbar.navigator.caption).toHaveText(result);
    });
  });
});
