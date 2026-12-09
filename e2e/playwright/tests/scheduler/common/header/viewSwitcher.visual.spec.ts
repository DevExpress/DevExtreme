import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import Scheduler from '../../../../models/scheduler';

test.describe('Scheduler header - View switcher', () => {
  [true, false].forEach((useDropDownViewSwitcher) => {
    test(`view switcher should not be displayed if views has only one element when useDropDownViewSwitcher: ${useDropDownViewSwitcher}`, async ({ page }) => {
      await createWidget(page, 'dxScheduler', {
        currentDate: new Date(2020, 2, 2),
        currentView: 'day',
        views: ['day'],
        useDropDownViewSwitcher,
        height: 580,
      });

      const { toolbar } = new Scheduler(page, DEFAULT_SELECTOR);

      await testScreenshot(
        page,
        `toolbar-without-view-switcher-(useDropDownViewSwitcher=${useDropDownViewSwitcher}).png`,
        { element: toolbar.element },
      );
    });
  });
});
