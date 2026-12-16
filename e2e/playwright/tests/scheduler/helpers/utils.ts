import type { Page } from '@playwright/test';
import { DEFAULT_SELECTOR } from '../../../helpers/const';

// The scheduler renders the cells of a new virtual position on the scroll event, which comes with
// the next frame, and the appointments on a timer after it. A timer with the same delay,
// queued after that one, runs after it.
export const waitForVirtualRender = async (page: Page): Promise<void> => page.evaluate(
  (selector) => new Promise<void>((resolve) => {
    const instance = ($(selector) as any).dxScheduler('instance');
    const delay: number = instance.getWorkSpace().renderer.getRenderTimeout();

    requestAnimationFrame(() => requestAnimationFrame(() => {
      // eslint-disable-next-line no-restricted-syntax -- waits for the queued render, not for time
      setTimeout(resolve, delay);
    }));
  }),
  DEFAULT_SELECTOR,
);

export const scrollTo = async (page: Page, x: number, y: number): Promise<void> => page.evaluate(
  ({ selector, left, top }) => {
    const instance = ($(selector) as any).dxScheduler('instance');

    instance.getWorkSpaceScrollable().scrollTo({ top, left });
  },
  { selector: DEFAULT_SELECTOR, left: x, top: y },
);

export const scrollToDate = async (
  page: Page,
  date: Date,
  groups?: Record<string, unknown>,
): Promise<void> => page.evaluate(
  ({ selector, targetDate, targetGroups }) => {
    const instance = ($(selector) as any).dxScheduler('instance');

    instance.scrollTo(targetDate, targetGroups);
  },
  { selector: DEFAULT_SELECTOR, targetDate: date, targetGroups: groups },
);
