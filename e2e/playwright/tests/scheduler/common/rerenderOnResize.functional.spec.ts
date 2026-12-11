import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { setStyleAttribute } from '../../../helpers/domUtils';
import Scheduler from '../../../models/scheduler';
import { createScheduler } from '../helpers/rerenderOnResize';

test.describe('Re-render on resize', () => {
  test.describe('800x400', () => {
    test.use({ browserSize: [800, 400] });

    test('Appointment should re-rendered on window resize-up (T1139566)', async ({ page }) => {
      await createScheduler(page, DEFAULT_SELECTOR, { currentView: 'workWeek' });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const { element } = scheduler.getAppointment('test');

      await setStyleAttribute(page, element, 'background-color: red;');
      await expect(element).toHaveAttribute('style', /transform: translate\(0px, 0px\); width: \d+\.\d+px; height: \d+px; background-color: red;/);
    });
  });

  test.describe('300x300', () => {
    test.use({ browserSize: [300, 300] });

    test('Appointment should not re-rendered on window resize when width and height not set (T1139566)', async ({ page }) => {
      await createScheduler(page, DEFAULT_SELECTOR);

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const { element } = scheduler.getAppointment('test');

      await setStyleAttribute(page, element, 'background-color: red;');

      await expect(element).toHaveAttribute('style', 'transform: translate(0px, 30px); width: 200px; height: 70px; background-color: red;');
    });
  });
});
