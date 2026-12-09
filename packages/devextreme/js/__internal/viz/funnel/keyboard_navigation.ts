import messageLocalization from '@ts/core/localization/message';
import { isDefined } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { drawPolygonFocusRing } from '@ts/viz/core/focus_ring';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import type { InteractiveLegend, LegendItemView } from '@ts/viz/core/keyboard_navigation';
import {
  describePosition,
  getListNeighbor,
  getStrokeHalfWidth,
  isListNavigationKey,
  joinPhrases,
  joinSentences,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type Item from '@ts/viz/funnel/item';

export class FunnelKeyboardNavigation extends ItemKeyboardNavigation<Item> {
  private focusedIndex = 0;

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizFunnel-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizFunnel-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizFunnel-instructions');
  }

  private getItems(): Item[] {
    const items = (this.widget._items ?? []) as Item[];
    return this.widget._getOption('inverted', true) ? [...items].reverse() : items;
  }

  private getItemById(id: number | undefined): Item | undefined {
    return this.getItems().find((item) => item.id === id);
  }

  protected isNavigationKey(keyName: string): boolean {
    return isListNavigationKey(keyName);
  }

  protected getFirstItem(): Item | undefined {
    return this.getItems()[0];
  }

  protected getNextItem(current: Item, keyName: string): Item | undefined {
    return getListNeighbor(this.getItems(), current, keyName);
  }

  protected restoreFocusedItem(): Item | null {
    const items = this.getItems();
    return items[Math.min(this.focusedIndex, items.length - 1)] ?? null;
  }

  protected showItem(item: Item): void {
    this.focusedIndex = Math.max(this.getItems().indexOf(item), 0);
    this.widget.clearHover();
    item.hover(true);
    if (this.widget._tooltip.isEnabled()) {
      item.showTooltip();
    }
  }

  protected hideItem(): void {
    this.widget.clearHover();
    this.widget.hideTooltip();
  }

  protected drawItemFocusRing(item: Item, group: SvgElementInstance): void {
    drawPolygonFocusRing(
      this.getRenderer(),
      group,
      item.coords,
      this.getFocusRingColors(),
      this.widget._canvas,
      getStrokeHalfWidth(item.element),
    );
  }

  protected activateItem(item: Item, event: EngineEvent): void {
    this.widget._eventTrigger('itemClick', { item, event });
  }

  protected getInteractiveLegend(): InteractiveLegend {
    return {
      isItemVisible: (): boolean => true,
      activateItem: (legendItem: LegendItemView, event: EngineEvent): void => {
        this.widget._eventTrigger('legendClick', {
          item: this.getItemById(legendItem.tracker.id),
          event,
        });
      },
      hoverItem: (legendItem: LegendItemView): void => {
        this.widget.clearHover();
        this.getItemById(legendItem.tracker.id)?.hover(true);
      },
      clearHover: (): void => {
        this.widget.clearHover();
      },
    };
  }

  protected describeItem(item: Item): string {
    const valueText = this.formatValue(item.value);
    return joinPhrases([
      isDefined(item.argument) ? `${item.argument}: ${valueText}` : valueText,
      this.widget._tooltip.formatValue(item.percent, 'percent'),
      item.isSelected() ? messageLocalization.format('vizChart-selected') : undefined,
      describePosition(this.getItems(), item),
    ]);
  }

  protected describeWidget(): string {
    return joinSentences([
      this.getTitle(),
      messageLocalization.format('vizFunnel-itemCount', this.getItems().length),
    ]);
  }
}
