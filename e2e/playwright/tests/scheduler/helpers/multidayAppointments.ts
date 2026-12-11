import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import type Scheduler from '../../../models/scheduler';

const expectClientSizeWithin = async (
  element: Locator,
  property: 'clientWidth' | 'clientHeight',
  min: number,
  max: number,
): Promise<void> => {
  const getSize = (): Promise<number> => element.evaluate((node, name) => node[name], property);

  await expect.poll(getSize).toBeGreaterThanOrEqual(min);
  await expect.poll(getSize).toBeLessThanOrEqual(max);
};

export const checkAllDayAppointment = async (
  scheduler: Scheduler,
  title: string,
  index: number,
  reduceType: 'head' | 'body' | 'tail' | undefined,
  width: number,
): Promise<void> => {
  const appointment = scheduler.getAppointment(title, index);
  const isReduced = reduceType !== undefined;

  await expect(appointment.reducedIcon).toBeAttached({ attached: isReduced });
  await appointment.expectState('reducedHead', reduceType === 'head');
  await appointment.expectState('reducedBody', reduceType === 'body');
  await appointment.expectState('reducedTail', reduceType === 'tail');
  await appointment.expectState('allDay');
  await expectClientSizeWithin(appointment.element, 'clientWidth', width - 1, width + 1);
};

export const checkRegularAppointment = async (
  scheduler: Scheduler,
  title: string,
  index: number,
  reduceType: 'head' | 'body' | 'tail' | undefined,
  height: number,
): Promise<void> => {
  const appointment = scheduler.getAppointment(title, index);
  const isReduced = reduceType !== undefined;

  await expect(appointment.reducedIcon).toBeAttached({ attached: isReduced });
  await appointment.expectState('reducedHead', reduceType === 'head');
  await appointment.expectState('reducedBody', reduceType === 'body');
  await appointment.expectState('reducedTail', reduceType === 'tail');
  await expectClientSizeWithin(appointment.element, 'clientHeight', height - 1, height + 1);
};
