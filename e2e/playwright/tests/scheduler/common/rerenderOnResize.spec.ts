import type { Page } from '@playwright/test';
import type { Properties } from 'devextreme/ui/scheduler';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { setStyleAttribute } from '../../../helpers/domUtils';
import { getThemeName } from '../../../helpers/themeUtils';
import Scheduler from '../../../models/scheduler';

const createScheduler = async (page: Page, container: string, options?: Properties): Promise<void> => createWidget(page, 'dxScheduler', {
  currentDate: new Date(2020, 8, 7),
  startDayHour: 8,
  endDayHour: 20,
  cellDuration: 60,
  scrolling: {
    mode: 'virtual',
  },
  currentView: 'Timeline',
  views: [{
    type: 'timelineWorkWeek',
    name: 'Timeline',
    groupOrientation: 'vertical',
  }],
  dataSource: [{
    startDate: new Date(2020, 8, 7, 8),
    endDate: new Date(2020, 8, 7, 9),
    text: 'test',
  }],
  ...options,
}, container);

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
