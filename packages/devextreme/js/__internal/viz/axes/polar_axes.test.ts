import {
  describe, expect, it, jest,
} from '@jest/globals';
import { tick as createTick } from '@ts/viz/axes/tick';

import { circularSpider } from './polar_axes';

jest.mock('@ts/viz/axes/tick', () => ({
  ...jest.requireActual<typeof import('@ts/viz/axes/tick')>('@ts/viz/axes/tick'),
  tick: jest.fn(() => (value: unknown): { value: unknown; initCoords: () => void } => ({
    value,
    initCoords: jest.fn(),
  })),
}));

describe('circularSpider axis', () => {
  it('should create the spider ticks with the axis renderer', () => {
    const renderer = {};
    const axis = {
      _renderer: renderer,
      getFullTicks: (): number[] => [0, 1, 2],
      _getSkippedCategory: (): undefined => undefined,
    };

    const spiderTicks: unknown = Reflect.apply(circularSpider.getSpiderTicks, axis, []);

    expect(spiderTicks).toHaveLength(3);
    expect(jest.mocked(createTick)).toHaveBeenCalledTimes(1);

    const [axisArg, rendererArg] = jest.mocked(createTick).mock.calls[0];

    expect(axisArg).toBe(axis);
    expect(rendererArg).toBe(renderer);
  });
});
