import type { Page } from '@playwright/test';
import { DEFAULT_SELECTOR } from '../../../helpers/const';

// The scheduler renders the cells of a new virtual position on the scroll event, which comes with
// the next frame, and the appointments on a 15 ms timer after it. A timer with the same delay,
// queued after that one, runs after it.
const VIRTUAL_APPOINTMENTS_RENDER_DELAY = 15;

export const waitForVirtualRender = async (page: Page): Promise<void> => page.evaluate(
  (delay) => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      // eslint-disable-next-line no-restricted-syntax -- waits for the queued render, not for time
      setTimeout(resolve, delay);
    }));
  }),
  VIRTUAL_APPOINTMENTS_RENDER_DELAY,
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
