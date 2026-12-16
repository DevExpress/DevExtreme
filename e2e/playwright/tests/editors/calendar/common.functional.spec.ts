import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import Calendar from '../../../models/calendar';
import { expectClass } from '../../../models/internal/classMatcher';

const STATE_HOVER_CLASS = 'dx-state-hover';

const GESTURE_COVER_CLASS = 'dx-gesture-cover';

test.describe('Calendar', () => {
  test('Grabbing cursor should be shown during swipe', async ({ page }) => {
    await createWidget(page, 'dxCalendar', {
      value: new Date(2021, 9, 17),
    });

    const calendar = new Calendar(page, DEFAULT_SELECTOR);

    await calendar.showGestureCover();

    const gestureCover = page.locator(`.${GESTURE_COVER_CLASS}`);

    await expect(gestureCover).toHaveCSS('cursor', 'auto');

    await calendar.swipeStart();

    await expect(gestureCover).toHaveCSS('cursor', 'grabbing');

    await calendar.swipe(0.4);

    await expect(gestureCover).toHaveCSS('cursor', 'grabbing');

    await calendar.swipeEnd();

    await expect(gestureCover).toHaveCSS('cursor', 'auto');
  });

  test('Cells on month view should have hover state class after hover when zoomLevel has been changed from "year" to "month" by click on cell', async ({ page }) => {
    await createWidget(page, 'dxCalendar', {
      zoomLevel: 'year',
      value: new Date(2021, 9, 17),
    });

    const calendar = new Calendar(page, DEFAULT_SELECTOR);

    await calendar.getView().getMonthCellByDate(new Date(2021, 9, 17)).click();

    const targetCell = calendar.getView().getCellByDate(new Date(2021, 9, 19));

    await targetCell.hover();
    await expectClass(targetCell, STATE_HOVER_CLASS);
  });
});
