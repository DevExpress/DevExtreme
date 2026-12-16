import {
  InjectionToken,
  NgZone,
  PendingTasks,
  PLATFORM_ID,
  inject,
} from '@angular/core';

import { isPlatformServer } from '@angular/common';

import { isZoneless } from '../zone-mode';
import WARNING_CODES from '../warning-codes';
import { logWarning } from '../warning-helper';

import type { ServerRenderingTracker, ServerRenderingTrackerType } from './tracker';

export { ServerRenderingTracker, type ServerRenderingTrackerType } from './tracker';
export { GridServerRenderingTracker } from './grid-tracker';
export { SchedulerServerRenderingTracker } from './scheduler-tracker';

const SERVER_RENDERING_TIMEOUT = 10000;

export const DX_SERVER_RENDERING_TIMEOUT = new InjectionToken<number>('DX_SERVER_RENDERING_TIMEOUT', {
  providedIn: 'root',
  factory: () => SERVER_RENDERING_TIMEOUT,
});

export class ServerRendering {
  private tracker?: ServerRenderingTracker;

  private expiredInstance?: unknown;

  constructor(
    private readonly pendingTasks: PendingTasks,
    private readonly timeout: number,
  ) {}

  track(instance: any, Tracker: ServerRenderingTrackerType): void {
    if (instance === this.expiredInstance) {
      return;
    }

    if (this.tracker?.instance !== instance) {
      this.dispose();
      const tracker = new Tracker(instance, {
        pendingTasks: this.pendingTasks,
        timeout: this.timeout,
        onExpire: () => this.expire(tracker),
      });
      this.tracker = tracker;
      tracker.attach();
    }

    this.tracker.check();
  }

  dispose(): void {
    const { tracker } = this;
    this.tracker = undefined;
    tracker?.detach();
  }

  private expire(tracker: ServerRenderingTracker): void {
    if (this.tracker !== tracker) {
      return;
    }

    this.expiredInstance = tracker.instance;
    this.dispose();
    logWarning(WARNING_CODES.SERVER_RENDERING_TIMEOUT_EXPIRED, {
      widget: tracker.instance.NAME ?? tracker.instance.constructor?.name,
      timeout: this.timeout,
    });
  }
}

export function injectServerRendering(): ServerRendering | null {
  const timeout = inject(DX_SERVER_RENDERING_TIMEOUT);

  if (!isPlatformServer(inject(PLATFORM_ID))
    || !isZoneless(inject(NgZone))
    || !(timeout > 0)) {
    return null;
  }

  return new ServerRendering(inject(PendingTasks), timeout);
}
