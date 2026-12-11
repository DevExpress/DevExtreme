import messageLocalization from '@ts/core/localization/message';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import {
  describePosition,
  getListNeighbor,
  isListNavigationKey,
  joinPhrases,
  joinSentences,
} from '@ts/viz/core/keyboard_navigation';

export interface TrackedGraphic {
  element: Element;
}

export abstract class BaseGaugeKeyboardNavigation<TItem> extends ItemKeyboardNavigation<TItem> {
  private focusedIndex = 0;

  protected abstract getItems(): TItem[];

  protected abstract getTrackerElement(item: TItem): Element;

  protected abstract describeValues(): string[];

  protected abstract getScaleBounds(): string[];

  protected isNavigationKey(keyName: string): boolean {
    return isListNavigationKey(keyName);
  }

  protected getFirstItem(): TItem | undefined {
    return this.getItems()[0];
  }

  protected getNextItem(current: TItem, keyName: string): TItem | undefined {
    return getListNeighbor(this.getItems(), current, keyName);
  }

  protected restoreFocusedItem(): TItem | null {
    const items = this.getItems();
    return items[Math.min(this.focusedIndex, items.length - 1)] ?? null;
  }

  protected showItem(item: TItem): void {
    this.focusedIndex = Math.max(this.getItems().indexOf(item), 0);
    if (this.widget._tooltip.isEnabled()) {
      this.widget._tracker._showTooltip({ target: this.getTrackerElement(item) });
    }
  }

  protected hideItem(): void {
    this.widget._tracker._hideTooltip();
  }

  protected describeWidget(): string {
    const [start, end] = this.getScaleBounds();
    return joinSentences([
      this.getTitle(),
      messageLocalization.format('vizGauge-scale', start, end),
      ...this.describeValues(),
    ]);
  }

  protected describeWithPosition(item: TItem, description: string): string {
    return joinPhrases([description, describePosition(this.getItems(), item)]);
  }
}
