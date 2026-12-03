/* eslint-disable func-names */

import type { ArgumentAxis } from '@js/viz/chart';
import { dateUtils } from '@ts/core/utils/date';

type DateSource = NonNullable<ArgumentAxis['holidays']>[number];

interface DateBreak {
  from: Date;
  to: Date;
}

interface DateGapBreak extends DateBreak {
  gapSize: ReturnType<typeof dateUtils.convertMillisecondsToDateUnits>;
}

interface Weekend {
  start: number;
  end: number;
}

type WeekendsState = [weekends: Weekend[], current: Weekend];

const days = [0, 1, 2, 3, 4, 5, 6];

function getWeekendDays(workdays: number[]): number[] {
  return days.filter((day) => !workdays.some((workDay) => workDay === day));
}

function getNextDayIndex(dayIndex: number): number {
  return (dayIndex + 1) % 7;
}

function dayBetweenWeekend(weekend: Weekend, day: number): boolean {
  let { start } = weekend;
  const { end } = weekend;

  while (start !== end) {
    if (start === day) {
      return true;
    }
    start = getNextDayIndex(start);
  }

  return false;
}

function getDaysDistance(day: number, end: number): number {
  let dayIndex = day;
  let length = 0;

  while (dayIndex !== end) {
    dayIndex = getNextDayIndex(dayIndex);
    length += 1;
  }

  return length;
}

function separateBreak(scaleBreak: DateBreak, day: Date): DateBreak[] {
  const result: DateBreak[] = [];
  const dayEnd = new Date(day);

  dayEnd.setDate(day.getDate() + 1);

  if (day > scaleBreak.from) {
    result.push({
      from: scaleBreak.from,
      to: day,
    });
  }

  if (dayEnd < scaleBreak.to) {
    result.push({
      from: dayEnd,
      to: scaleBreak.to,
    });
  }

  return result;
}

function getWeekEndDayIndices(workDays: number[]): number[] {
  const indices = getWeekendDays(workDays);

  if (indices.length < 7) {
    while (getNextDayIndex(indices[indices.length - 1]) === indices[0]) {
      indices.unshift(indices.pop() as number);
    }
  }

  return indices;
}

function generateDateBreaksForWeekend(
  min: Date,
  max: Date,
  weekendDayIndices: number[],
): DateBreak[] {
  let day = min.getDate();
  const breaks: DateBreak[] = [];
  const weekends = weekendDayIndices.reduce((obj: WeekendsState, weekDay): WeekendsState => {
    let currentWeekEnd = obj[1];
    if (currentWeekEnd.start === undefined) {
      currentWeekEnd = {
        start: weekDay,
        end: getNextDayIndex(weekDay),
      };
      obj[0].push(currentWeekEnd);
      return [obj[0], currentWeekEnd];
    } if (currentWeekEnd.end === weekDay) {
      currentWeekEnd.end = getNextDayIndex(weekDay);
      return obj;
    }
    currentWeekEnd = {
      start: weekDay,
      end: getNextDayIndex(weekDay),
    };
    obj[0].push(currentWeekEnd);
    return [obj[0], currentWeekEnd];
  }, [[], {} as Weekend]);

  weekends[0].forEach((weekend) => {
    let currentDate = new Date(min);
    currentDate = dateUtils.trimTime(currentDate);

    while (currentDate < max) {
      day = currentDate.getDay();

      const date = currentDate.getDate();

      if (dayBetweenWeekend(weekend, day)) {
        const from = new Date(currentDate);

        currentDate.setDate(date + getDaysDistance(day, weekend.end));

        const to = new Date(currentDate);
        breaks.push({
          from,
          to,
        });
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }
  });

  return breaks;
}

function excludeWorkDaysFromWeekEndBreaks(
  breaks: DateBreak[],
  exactWorkDays: DateSource[],
): DateBreak[] {
  const result = breaks.slice();
  /* eslint-disable-next-line @typescript-eslint/init-declarations --
     set after the functions that read it */
  let i: number;
  const processWorkDay = function (workday: DateSource): void {
    const workdayDate = dateUtils.trimTime(new Date(workday));
    if (result[i].from <= workdayDate && result[i].to > workdayDate) {
      const separatedBreak = separateBreak(result[i], workdayDate);
      if (separatedBreak.length === 2) {
        result.splice(i, 1, separatedBreak[0], separatedBreak[1]);
      } else if (separatedBreak.length === 1) {
        result.splice(i, 1, separatedBreak[0]);
      } else {
        result.splice(i, 1);
      }
    }
  };

  for (i = 0; i < result.length; i += 1) {
    exactWorkDays.forEach(processWorkDay);
  }

  return result;
}

function generateBreaksForHolidays(
  min: Date,
  max: Date,
  holidays: DateSource[],
  weekendDayIndices: number[],
): DateBreak[] {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let day: number;
  const dayInWeekend = function (dayIndex: number): boolean {
    return dayIndex === day;
  };
  const adjustedMin = dateUtils.trimTime(min);
  const adjustedMax = dateUtils.trimTime(max);

  adjustedMax.setDate(max.getDate() + 1);

  return holidays.reduce((breaks: DateBreak[], holiday) => {
    const holidayDate = new Date(holiday);
    day = holidayDate.getDay();

    if (
      !weekendDayIndices.some(dayInWeekend)
      && holidayDate >= adjustedMin
      && holidayDate <= adjustedMax
    ) {
      const holidayStart: Date = dateUtils.trimTime(holidayDate);
      const holidayEnd: Date = new Date(holidayStart);
      holidayEnd.setDate(holidayStart.getDate() + 1);

      breaks.push({
        from: holidayStart,
        to: holidayEnd,
      });
    }
    return breaks;
  }, []);
}

function calculateGaps(breaks: DateBreak[]): DateGapBreak[] {
  return breaks.map((b) => ({
    from: b.from,
    to: b.to,
    gapSize: dateUtils.convertMillisecondsToDateUnits(b.to.getTime() - b.from.getTime()),
  }));
}

export function generateDateBreaks(
  min: Date,
  max: Date,
  workWeek: number[],
  singleWorkdays?: DateSource[],
  holidays?: DateSource[],
): DateGapBreak[] {
  const weekendDayIndices = getWeekEndDayIndices(workWeek);
  const breaks = generateDateBreaksForWeekend(min, max, weekendDayIndices);

  breaks.push(...generateBreaksForHolidays(min, max, holidays || [], weekendDayIndices));

  return calculateGaps(excludeWorkDaysFromWeekEndBreaks(breaks, singleWorkdays || []));
}
