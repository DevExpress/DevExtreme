import type { PendingTasks } from '@angular/core';

const CHECK_DELAY = 10;

const MAX_TIMER_DELAY = 2 ** 31 - 1;

export interface ServerRenderingTrackerOptions {
  pendingTasks: PendingTasks;
  timeout: number;
  onExpire: () => void;
}

export interface ServerRenderingOptionChange {
  name: string;
  fullName?: string;
  value?: unknown;
}

export class ServerRenderingTracker {
  protected dataSource: any = null;

  private removeTask?: () => void;

  private timer?: ReturnType<typeof setTimeout>;

  private deadline?: ReturnType<typeof setTimeout>;

  constructor(
    readonly instance: any,
    private readonly options: ServerRenderingTrackerOptions,
  ) {}

  attach(): void {
    this.instance.on('optionChanged', this.handleOptionChanged);
    this.instance.on('contentReady', this.handleChanged);
  }

  detach(): void {
    this.dataSource?.off('loadingChanged', this.handleChanged);
    this.dataSource?.off('loadError', this.handleLoadError);
    this.instance.off('optionChanged', this.handleOptionChanged);
    this.instance.off('contentReady', this.handleChanged);
    this.release();
  }

  check(): void {
    this.update(false);
  }

  protected isPending(dataSource: any): boolean {
    return !!dataSource?.isLoading() || dataSource?._hasPendingStoreRequests?.() === true;
  }

  protected startsLoading(e: ServerRenderingOptionChange): boolean {
    return e.name === 'dataSource'
      || (e.name === 'value' && !!this.instance.getDataSource?.());
  }

  protected onLoadError(): void {}

  protected readonly handleChanged = (): void => {
    this.update(false);
  };

  private readonly handleOptionChanged = (e: ServerRenderingOptionChange): void => {
    if (this.startsLoading(e)) {
      this.hold();
      this.scheduleCheck(0);
    }
  };

  private readonly handleLoadError = (): void => {
    this.onLoadError();
    this.update(false);
  };

  private update(canRelease: boolean): void {
    const dataSource = this.instance.getDataSource?.() ?? null;
    if (this.dataSource !== dataSource) {
      this.dataSource?.off('loadingChanged', this.handleChanged);
      this.dataSource?.off('loadError', this.handleLoadError);
      dataSource?.on('loadingChanged', this.handleChanged);
      dataSource?.on('loadError', this.handleLoadError);
      this.dataSource = dataSource;
    }

    if (this.isPending(dataSource)) {
      this.hold();
      if (!dataSource?.isLoading()) {
        this.scheduleCheck(CHECK_DELAY);
      }
    } else if (this.removeTask) {
      if (canRelease) {
        this.release();
      } else {
        this.scheduleCheck(0);
      }
    }
  }

  private scheduleCheck(delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.update(true);
    }, delay);
  }

  private hold(): void {
    if (this.removeTask) {
      return;
    }

    this.removeTask = this.options.pendingTasks.add();

    const { timeout, onExpire } = this.options;
    if (timeout <= MAX_TIMER_DELAY) {
      this.deadline = setTimeout(onExpire, timeout);
    }
  }

  private release(): void {
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    this.deadline = undefined;
    const { removeTask } = this;
    this.removeTask = undefined;
    removeTask?.();
  }
}

export type ServerRenderingTrackerType = new (
  instance: any,
  options: ServerRenderingTrackerOptions,
) => ServerRenderingTracker;
