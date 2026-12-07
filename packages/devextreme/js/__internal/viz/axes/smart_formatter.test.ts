import { describe, expect, it } from '@jest/globals';

import { smartFormatter } from './smart_formatter';

const formatNumeric = (
  tick: number,
  ticks: number[],
  tickInterval: number,
): string => smartFormatter(tick, {
  labelOptions: {},
  ticks,
  tickInterval,
  dataType: 'numeric',
  type: 'continuous',
});

describe('smartFormatter: numeric tick with a whole tick interval', () => {
  it.each([
    [0.5, 2, [0.5, 2.5, 4.5], '0.5'],
    [2.5, 2, [0.5, 2.5, 4.5], '2.5'],
    [12.75, 10, [2.75, 12.75], '12.75'],
    [1250.5, 1000, [1250.5, 2250.5], '1,250.5'],
  ])('should take the precision from the tick %p (tickInterval %p)', (tick, tickInterval, ticks, expected) => {
    expect(formatNumeric(tick, ticks, tickInterval)).toBe(expected);
  });

  it('should keep the format of a whole tick', () => {
    expect(formatNumeric(4000, [2000, 4000], 2000)).toBe('4K');
  });

  it.each([
    [1.1e21, 1e20, [1e21, 1.1e21], '1.1E+21'],
    [1.5e-7, 2, [], '0'],
  ])('should keep the format of the exponential tick %p (tickInterval %p)', (tick, tickInterval, ticks, expected) => {
    expect(formatNumeric(tick, ticks, tickInterval)).toBe(expected);
  });
});
