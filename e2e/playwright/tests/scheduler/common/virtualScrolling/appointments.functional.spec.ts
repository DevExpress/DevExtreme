import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { setStyleAttribute } from '../../../../helpers/domUtils';
import Scheduler from '../../../../models/scheduler';
import { scrollToDate, waitForVirtualRender } from '../../helpers/utils';

test.describe('Scheduler: Virtual Scrolling', () => {
  test('Appointment should not repaint after scrolling if present on viewport', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      height: 600,
      width: 800,
      currentDate: new Date(2020, 8, 7),
      scrolling: {
        mode: 'virtual',
      },
      currentView: 'week',
      views: [{
        type: 'week',
        intervalCount: 10,
      }],
      dataSource: [{
        startDate: new Date(2020, 8, 13, 2),
        endDate: new Date(2020, 8, 13, 3),
        text: 'test',
      }],
    });

    const scheduler = new Scheduler(page, DEFAULT_SELECTOR);
    const { element } = scheduler.getAppointment('', 0);

    await setStyleAttribute(page, element, 'background-color: red;');
    const initialStyle = await element.getAttribute('style');

    await scrollToDate(page, new Date(2020, 8, 17, 4));
    await waitForVirtualRender(page);

    await expect(element).toHaveAttribute('style', initialStyle ?? '');
  });
});
