import messageLocalization from '@ts/core/localization/message';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { normalizeKeyName } from '@ts/events/utils/index';
import { joinSentences, toKeyboardEvent, VizKeyboardNavigation } from '@ts/viz/core/keyboard_navigation';
import { formatSparklineValue } from '@ts/viz/sparklines/keyboard_navigation';

export class BulletKeyboardNavigation extends VizKeyboardNavigation {
  protected getRootAttributes(): Record<string, string | number> {
    return {
      tabindex: 0,
      role: 'img',
      'aria-roledescription': messageLocalization.format('vizBullet-roleDescription'),
    };
  }

  protected getDefaultLabel(): string {
    return this.describeWidget();
  }

  protected formatValue(value: unknown): string {
    return formatSparklineValue(this.widget, value);
  }

  protected describeWidget(): string {
    const {
      value, target, startScaleValue, endScaleValue,
    } = this.widget._allOptions;
    return joinSentences([
      messageLocalization.format('vizBullet-value', this.formatValue(value)),
      messageLocalization.format('vizBullet-target', this.formatValue(target)),
      messageLocalization.format(
        'vizBullet-scale',
        this.formatValue(startScaleValue),
        this.formatValue(endScaleValue),
      ),
    ]);
  }

  protected redrawFocusRing(): void {}

  protected update(): void {}

  protected reset(): void {
    this.widget._hideTooltip();
  }

  protected handleKeyDown(event: EngineEvent): void {
    if (event.target === this.element
      && normalizeKeyName(toKeyboardEvent(event)) === 'escape'
      && this.widget._tooltipShown) {
      event.preventDefault();
      this.widget._hideTooltip();
    }
  }

  protected handleFocusIn(event: EngineEvent): void {
    super.handleFocusIn(event);
    if (event.target === this.element) {
      this.widget._showTooltip();
    }
  }

  protected handleFocusOut(event: EngineEvent): void {
    if (event.target === this.element) {
      this.widget._hideTooltip();
    }
    super.handleFocusOut(event);
  }
}
