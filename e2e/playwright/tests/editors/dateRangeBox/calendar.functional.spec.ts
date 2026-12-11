import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import DateRangeBox from '../../../models/dateRangeBox';
import { expectClass } from '../../../models/internal/classMatcher';
import { createDateRangeBox, expectRangeCells } from './calendar.helpers';

const STATE_HOVER_CLASS = 'dx-state-hover';

test.describe('DateRangeBox range selection', () => {
  test('Cells classes after hover cells, value: [null, null]', async ({ page }) => {
    await createDateRangeBox(page, 'width: 800px; height: 500px;', {
      value: [null, null],
      openOnFieldClick: true,
      width: 500,
      calendarOptions: {
        currentDate: new Date(2021, 9, 19),
      },
    });

    const dateRangeBox = new DateRangeBox(page, '#dateRangeBox');

    await dateRangeBox.getStartDateBox().input.click();

    const calendar = dateRangeBox.getCalendar();

    await expectRangeCells(calendar, [0, 0, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/12').hover();

    await expectRangeCells(calendar, [0, 0, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/25').hover();

    await expectRangeCells(calendar, [0, 0, 0], [0, 0, 0]);
  });

  test('Cells classes after hover date < startDate & date > startDate, currentSelection: startDate, value: [new Date(2021, 9, 17), null]', async ({ page }) => {
    await createDateRangeBox(page, 'width: 800px; height: 500px;', {
      value: [new Date(2021, 9, 17), null],
      openOnFieldClick: true,
      width: 500,
      calendarOptions: {
        currentDate: new Date(2021, 9, 19),
      },
    });

    const dateRangeBox = new DateRangeBox(page, '#dateRangeBox');

    await dateRangeBox.getStartDateBox().input.click();

    const calendar = dateRangeBox.getCalendar();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/12').hover();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/25').hover();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);
  });

  test('Cells classes after hover date < startDate, currentSelection: endDate, value: [new Date(2021, 9, 17), null]', async ({ page }) => {
    await createDateRangeBox(page, 'width: 800px; height: 500px;', {
      value: [new Date(2021, 9, 17), null],
      openOnFieldClick: true,
      width: 500,
      calendarOptions: {
        currentDate: new Date(2021, 9, 19),
      },
    });

    const dateRangeBox = new DateRangeBox(page, '#dateRangeBox');

    await dateRangeBox.getEndDateBox().input.click();

    const calendar = dateRangeBox.getCalendar();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/12').hover();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);
  });

  test('Cells classes after hover and select date > startDate, currentSelection: endDate, value: [new Date(2021, 9, 17), null]', async ({ page }) => {
    await createDateRangeBox(page, 'width: 800px; height: 500px; padding-top: 10px;', {
      value: [new Date(2021, 9, 17), null],
      openOnFieldClick: true,
      width: 500,
      calendarOptions: {
        currentDate: new Date(2021, 9, 19),
      },
    });

    const dateRangeBox = new DateRangeBox(page, '#dateRangeBox');

    await dateRangeBox.getEndDateBox().input.click();

    const calendar = dateRangeBox.getCalendar();

    await expectRangeCells(calendar, [0, 1, 0], [0, 0, 0]);

    await calendar.getCellByDate('2021/10/24').hover();

    await expectRangeCells(calendar, [0, 1, 0], [8, 1, 1]);
  });

  test(`Hovered cell should have "${STATE_HOVER_CLASS}" class after one date selected (disableOutOfRangeSelection=true)`, async ({ page }) => {
    await createWidget(page, 'dxDateRangeBox', {
      disableOutOfRangeSelection: true,
      calendarOptions: {
        // @ts-expect-error private option
        currentDate: new Date('2020/02/20'),
      },
    }, DEFAULT_SELECTOR);

    const dateRangeBox = new DateRangeBox(page, DEFAULT_SELECTOR);

    await dateRangeBox.getStartDateBox().input.click();

    const calendar = dateRangeBox.getCalendar();

    await calendar.getCellByDate('2020/02/20').click();

    const targetCell = calendar.getView().getCellByDate(new Date('2020/02/22'));

    await targetCell.hover();
    await expectClass(targetCell, STATE_HOVER_CLASS);
  });

  test('Dates selection with focusStateEnabled=false', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'dateRangeBox');

    await createWidget(page, 'dxDateRangeBox', {
      value: [new Date('2020/02/20'), new Date('2020/02/22')],
      width: 500,
      focusStateEnabled: false,
    }, '#dateRangeBox');

    const dateRangeBox = new DateRangeBox(page, '#dateRangeBox');
    const calendar = dateRangeBox.getCalendar();

    await dateRangeBox.getStartDateBox().input.click();

    await calendar.getCellByDate('2020/02/10').click();

    await calendar.getCellByDate('2020/02/25').click();

    const expectedStartDate = new Date('2020/02/10');
    const expectedEndDate = new Date('2020/02/25');

    await expect.poll(() => dateRangeBox.option('opened')).toBe(false);
    await expect.poll(() => dateRangeBox.option('value')).toEqual([expectedStartDate, expectedEndDate]);
  });
});
