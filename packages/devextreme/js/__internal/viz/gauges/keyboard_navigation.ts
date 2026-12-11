import messageLocalization from '@ts/core/localization/message';
import { drawArcFocusRing, drawRectFocusRing } from '@ts/viz/core/focus_ring';
import type { OutlinedGraphic } from '@ts/viz/core/keyboard_navigation';
import { getArcOutline } from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { TrackedGraphic } from '@ts/viz/gauges/base_keyboard_navigation';
import { BaseGaugeKeyboardNavigation } from '@ts/viz/gauges/base_keyboard_navigation';

interface GaugeIndicator {
  enabled?: boolean | null;
  visible?: boolean;
  value: () => unknown;
  _rootElement: TrackedGraphic;
  _trackerElement: TrackedGraphic;
  _mainItem?: OutlinedGraphic;
}

function isArc(graphic: OutlinedGraphic): boolean {
  return Number(graphic.attr('outerRadius')) > 0;
}

function hasValue(indicator: GaugeIndicator | null | undefined): indicator is GaugeIndicator {
  return !!indicator?.enabled && !!indicator.visible && Number.isFinite(indicator.value());
}

export class GaugeKeyboardNavigation extends BaseGaugeKeyboardNavigation<GaugeIndicator> {
  protected getDefaultLabel(): string {
    return messageLocalization.format('vizGauge-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizGauge-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizGauge-instructions');
  }

  private getValueIndicator(): GaugeIndicator | null | undefined {
    return this.widget._valueIndicator as GaugeIndicator | null | undefined;
  }

  private getSubvalueIndicators(): GaugeIndicator[] {
    return ((this.widget._subvalueIndicatorsSet?._indicators ?? []) as GaugeIndicator[])
      .filter(hasValue);
  }

  protected getItems(): GaugeIndicator[] {
    const valueIndicator = this.getValueIndicator();
    return [
      ...(hasValue(valueIndicator) ? [valueIndicator] : []),
      ...this.getSubvalueIndicators(),
    ];
  }

  protected getTrackerElement(indicator: GaugeIndicator): Element {
    return indicator._trackerElement.element;
  }

  protected getScaleBounds(): string[] {
    const scale = this.widget._scale;
    const labelOptions = scale.getOptions().label;
    const domain = this.widget._translator.getDomain() as number[];
    return domain.map((value) => scale.formatLabel(value, labelOptions) as string);
  }

  protected describeValues(): string[] {
    const valueIndicator = this.getValueIndicator();
    const subvalues = this.getSubvalueIndicators()
      .map((indicator) => this.formatValue(indicator.value()));
    return [
      hasValue(valueIndicator)
        ? messageLocalization.format('vizGauge-value', this.formatValue(valueIndicator.value()))
        : '',
      subvalues.length
        ? messageLocalization.format('vizGauge-subvalues', subvalues.join(', '))
        : '',
    ];
  }

  protected describeItem(indicator: GaugeIndicator): string {
    const messageKey = indicator === this.getValueIndicator() ? 'vizGauge-value' : 'vizGauge-subvalue';
    return this.describeWithPosition(
      indicator,
      messageLocalization.format(messageKey, this.formatValue(indicator.value())),
    );
  }

  protected drawItemFocusRing(indicator: GaugeIndicator, group: SvgElementInstance): void {
    const renderer = this.getRenderer();
    const colors = this.getFocusRingColors();
    const mainItem = indicator._mainItem;
    if (mainItem && isArc(mainItem)) {
      drawArcFocusRing(renderer, group, getArcOutline(mainItem), colors, this.widget._canvas);
      return;
    }
    const outlinedElement = mainItem?.element ?? indicator._rootElement.element;
    drawRectFocusRing(renderer, group, this.getRootRelativeRect(outlinedElement), colors);
  }
}
