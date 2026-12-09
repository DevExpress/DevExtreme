import messageLocalization from '@ts/core/localization/message';
import { drawArcFocusRing } from '@ts/viz/core/focus_ring';
import type { LegendItemView, OutlinedGraphic } from '@ts/viz/core/keyboard_navigation';
import { getArcOutline, joinPhrases } from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { TrackedGraphic } from '@ts/viz/gauges/base_keyboard_navigation';
import { BaseGaugeKeyboardNavigation } from '@ts/viz/gauges/base_keyboard_navigation';

interface GaugeBar {
  index: number;
  _visible?: boolean;
  _bar: OutlinedGraphic;
  _tracker: TrackedGraphic;
  getValue: () => number;
}

export class BarGaugeKeyboardNavigation extends BaseGaugeKeyboardNavigation<GaugeBar> {
  protected getDefaultLabel(): string {
    return messageLocalization.format('vizBarGauge-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizBarGauge-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizBarGauge-instructions');
  }

  protected getItems(): GaugeBar[] {
    return ((this.widget._bars ?? []) as GaugeBar[]).filter((bar) => bar._visible);
  }

  protected getTrackerElement(bar: GaugeBar): Element {
    return bar._tracker.element;
  }

  protected getScaleBounds(): string[] {
    const domain = this.widget._translator.getDomain() as number[];
    return domain.map((value) => this.formatValue(value));
  }

  protected describeValues(): string[] {
    return [messageLocalization.format('vizBarGauge-barCount', this.getItems().length)];
  }

  private getCustomLegendText(bar: GaugeBar): string | undefined {
    const items = (this.widget._legend?._items ?? []) as LegendItemView[];
    const item = items.find((legendItem) => legendItem.tracker?.id === bar.index
      && legendItem.group?.element?.isConnected);
    const text = item?.label.attr('text');
    const defaultText = (this.widget._getLegendData() as { id: number; text: string }[])
      .find((data) => data.id === bar.index)?.text;
    return text === defaultText ? undefined : text;
  }

  protected describeItem(bar: GaugeBar): string {
    return this.describeWithPosition(
      bar,
      joinPhrases([this.getCustomLegendText(bar), this.formatValue(bar.getValue())]),
    );
  }

  protected drawItemFocusRing(bar: GaugeBar, group: SvgElementInstance): void {
    drawArcFocusRing(
      this.getRenderer(),
      group,
      getArcOutline(bar._bar),
      this.getFocusRingColors(),
      this.widget._canvas,
    );
  }
}
