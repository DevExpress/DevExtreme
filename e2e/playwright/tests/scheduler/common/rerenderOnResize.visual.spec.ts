import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { setStyleAttribute } from '../../../helpers/domUtils';
import { getThemeName } from '../../../helpers/themeUtils';
import Scheduler from '../../../models/scheduler';
import { createScheduler } from '../helpers/rerenderOnResize';

test.describe('Re-render on resize', () => {
  test.describe('300x400', () => {
    test.use({ browserSize: [300, 400] });

    test('Appointment should not re-rendered on window resize when width and height have percent value (T1139566)', async ({ page }) => {
      await createScheduler(page, DEFAULT_SELECTOR, { width: '100%', height: '100%' });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const { element } = scheduler.getAppointment('test');

      await setStyleAttribute(page, element, 'background-color: red;');

      await expect(element).toHaveAttribute('style', 'transform: translate(0px, 30px); width: 200px; height: 70px; background-color: red;');
    });
  });

  test.describe('300x300', () => {
    test.use({ browserSize: [300, 300] });

    test('Appointment should not re-rendered on window resize when width and height have static value (T1139566)', async ({ page, theme }) => {
      await createScheduler(page, DEFAULT_SELECTOR, { width: 600, height: 400 });

      const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
      const { element } = scheduler.getAppointment('test');

      await setStyleAttribute(page, element, 'background-color: red;');

      const height = getThemeName(theme) === 'fluent-next' ? '61.2539px' : '61.7539px';

      await expect(element).toHaveAttribute('style', `transform: translate(0px, 30px); width: 200px; height: ${height}; background-color: red;`);
    });
  });
});
