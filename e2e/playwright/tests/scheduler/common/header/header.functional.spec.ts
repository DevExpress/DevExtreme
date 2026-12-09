import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { classMatcher } from '../../../../models/internal/classMatcher';
import Scheduler from '../../../../models/scheduler';

test.describe('Scheduler header', () => {
  test('dateNavigator buttons should not be selected after clicking', async ({ page }) => {
    await createWidget(page, 'dxScheduler', {
      currentView: 'day',
      views: ['day'],
      height: 580,
    });

    const { toolbar } = new Scheduler(page, DEFAULT_SELECTOR);

    await toolbar.navigator.nextButton.click();

    await expect(toolbar.navigator.prevButton).not.toHaveClass(classMatcher('dx-item-selected'));
    await expect(toolbar.navigator.caption).not.toHaveClass(classMatcher('dx-item-selected'));
    await expect(toolbar.navigator.nextButton).not.toHaveClass(classMatcher('dx-item-selected'));
  });
});
