import messageLocalization from '@ts/core/localization/message';
import { renderer as $ } from '@ts/core/renderer';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { normalizeKeyName } from '@ts/events/utils/index';
import { isFocusLost } from '@ts/scheduler/utils/is_focus_lost';
import { drawArcFocusRing, drawCircleFocusRing, drawRectFocusRing } from '@ts/viz/core/focus_ring';
import type { FocusablePoint, InteractiveLegend, LegendItemView } from '@ts/viz/core/keyboard_navigation';
import {
  getArcOutline,
  joinPhrases,
  removeAttributes,
  toKeyboardEvent,
  VizKeyboardNavigation,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';

const MARKERLESS_POINT_DOT_RADIUS = 3;
const ARC_GRAPHIC_TYPE = 'arc';
const LEGEND_ATTRIBUTES = ['role', 'aria-label', 'aria-description'];
const LEGEND_ITEM_ATTRIBUTES = ['tabindex', 'role', 'aria-label', 'aria-description'];

export abstract class ItemKeyboardNavigation<TItem> extends VizKeyboardNavigation {
  protected focusedItem: TItem | null = null;

  protected isItemIndicatorShown = false;

  private legendElement: Element | null = null;

  private legendItemIndex = 0;

  private shouldRestoreLegendFocus = false;

  protected abstract getRoleDescription(): string;

  protected abstract getInstructions(): string;

  protected abstract isNavigationKey(keyName: string, keyboardEvent: KeyboardEvent): boolean;

  protected abstract getFirstItem(): TItem | undefined;

  protected abstract getNextItem(
    current: TItem,
    keyName: string,
    keyboardEvent: KeyboardEvent,
  ): TItem | undefined;

  protected abstract restoreFocusedItem(): TItem | null;

  protected abstract showItem(item: TItem): void;

  protected abstract hideItem(): void;

  protected abstract drawItemFocusRing(item: TItem, group: SvgElementInstance): void;

  protected abstract describeItem(item: TItem): string;

  protected activateItem?(item: TItem, event: EngineEvent, keyboardEvent: KeyboardEvent): void;

  protected getInteractiveLegend(): InteractiveLegend | null {
    return null;
  }

  protected handleExtraKey?(
    event: EngineEvent,
    keyName: string,
    keyboardEvent: KeyboardEvent,
  ): boolean;

  protected redrawFocusRing(): void {
    if (!this.isItemIndicatorShown || this.getActiveElement() !== this.element) {
      return;
    }
    const item = this.restoreFocusedItem();
    if (item) {
      this.focusedItem = item;
      this.drawItemFocusRing(item, this.createFocusRingGroup());
    }
  }

  protected getRootAttributes(): Record<string, string | number> {
    return {
      tabindex: 0,
      role: 'application',
      'aria-roledescription': this.getRoleDescription(),
      'aria-description': this.getInstructions(),
    };
  }

  protected update(): void {
    this.prepareLegend();
    if (this.shouldRestoreLegendFocus) {
      this.shouldRestoreLegendFocus = false;
      if (isFocusLost()) {
        this.moveLegendFocus(this.legendItemIndex);
      }
    }

    const activeElement = this.getActiveElement();
    if (activeElement === this.element && this.focusedItem && this.isItemIndicatorShown) {
      const item = this.restoreFocusedItem();
      if (item) {
        this.focusItem(item, false);
      } else {
        this.hideItemIndicator();
      }
    } else if (this.findLegendItemIndex(activeElement) >= 0 && activeElement?.matches(':focus-visible')) {
      this.showLegendItemFocus(this.findLegendItemIndex(activeElement));
    }
  }

  protected reset(): void {
    if (this.isItemIndicatorShown) {
      this.hideItemIndicator();
    }
    this.releaseLegend();
    this.focusedItem = null;
    this.legendItemIndex = 0;
  }

  protected handleKeyDown(event: EngineEvent): void {
    const keyboardEvent = toKeyboardEvent(event);
    const legendItemIndex = this.findLegendItemIndex(event.target);
    if (legendItemIndex >= 0) {
      this.handleLegendKeyDown(event, keyboardEvent, legendItemIndex);
      return;
    }
    if (event.target !== this.element) {
      return;
    }

    const keyName = normalizeKeyName(keyboardEvent);
    if (this.handleExtraKey?.(event, keyName, keyboardEvent)) {
      return;
    }
    if (this.isNavigationKey(keyName, keyboardEvent)) {
      event.preventDefault();
      this.moveItemFocus(keyName, keyboardEvent);
      return;
    }

    switch (keyName) {
      case 'enter':
      case 'space':
        if (this.focusedItem && this.isItemIndicatorShown) {
          this.activateFocusedItem(event, keyboardEvent);
        }
        break;
      case 'escape':
        if (this.isItemIndicatorShown) {
          event.preventDefault();
          this.hideItemIndicator();
        }
        break;
      default:
        break;
    }
  }

  protected handleFocusIn(event: EngineEvent): void {
    super.handleFocusIn(event);
    const legendItemIndex = this.findLegendItemIndex(event.target);
    if (legendItemIndex >= 0 && (event.target as Element).matches(':focus-visible')) {
      this.showLegendItemFocus(legendItemIndex);
    }
  }

  protected handleFocusOut(event: EngineEvent): void {
    if (event.target === this.element && this.isItemIndicatorShown) {
      this.hideItemIndicator();
    }
    if (this.findLegendItemIndex(event.target) >= 0) {
      this.getInteractiveLegend()?.clearHover();
      this.removeFocusRing();
      this.shouldRestoreLegendFocus = this.isRedrawing();
    }
    super.handleFocusOut(event);
  }

  protected focusItem(item: TItem | undefined, shouldAnnounce: boolean): void {
    if (!item) {
      return;
    }
    this.focusedItem = item;
    this.showItem(item);
    this.drawItemFocusRing(item, this.createFocusRingGroup());
    this.isItemIndicatorShown = true;

    if (shouldAnnounce) {
      this.announce(this.describeItem(item));
    }
  }

  protected drawPointFocusRing(point: FocusablePoint, group: SvgElementInstance): void {
    const renderer = this.getRenderer();
    const colors = this.getFocusRingColors();
    const { graphic } = point;

    if (graphic?.type === ARC_GRAPHIC_TYPE) {
      drawArcFocusRing(renderer, group, getArcOutline(graphic), colors, this.widget._canvas);
      return;
    }

    if (graphic && point.getMarkerVisibility() !== false) {
      const box = this.getGraphicBox(graphic);
      if (graphic.element instanceof SVGCircleElement) {
        const radius = box.width / 2;
        const centerY = box.y + box.height / 2;
        drawCircleFocusRing(renderer, group, box.x + radius, centerY, radius, colors);
      } else {
        drawRectFocusRing(renderer, group, box, colors, Number(graphic.attr('rx')) || 0);
      }
      return;
    }

    const anchor = point.getTooltipParams();
    drawCircleFocusRing(renderer, group, anchor.x, anchor.y, MARKERLESS_POINT_DOT_RADIUS, colors);
    renderer.circle(anchor.x, anchor.y, MARKERLESS_POINT_DOT_RADIUS)
      .attr({ fill: point.getColor(), stroke: 'none' })
      .append(group);
  }

  protected hideItemIndicator(): void {
    this.isItemIndicatorShown = false;
    this.hideItem();
    this.removeFocusRing();
  }

  private moveItemFocus(keyName: string, keyboardEvent: KeyboardEvent): void {
    const current = this.focusedItem ? this.restoreFocusedItem() : null;
    if (!current) {
      this.focusItem(this.getFirstItem(), true);
      return;
    }
    if (!this.isItemIndicatorShown) {
      this.focusItem(current, true);
      return;
    }
    this.focusItem(this.getNextItem(current, keyName, keyboardEvent), true);
  }

  private activateFocusedItem(event: EngineEvent, keyboardEvent: KeyboardEvent): void {
    const item = this.focusedItem;
    if (!item || !this.activateItem) {
      return;
    }
    event.preventDefault();
    this.activateItem(item, event, keyboardEvent);

    if (!this.isAttached) {
      return;
    }
    const restored = this.restoreFocusedItem();
    if (restored) {
      this.focusItem(restored, true);
    }
  }

  private prepareLegend(): void {
    const legendElement: Element | undefined = this.widget._legend?._legendGroup?.element;
    const items = this.getLegendItems();
    const legend = this.getInteractiveLegend();
    if (!legendElement || !items.length || !legend) {
      this.releaseLegend();
      return;
    }
    if (this.legendElement !== legendElement) {
      this.releaseLegend();
      this.legendElement = legendElement;
    }
    legendElement.setAttribute('role', 'group');
    legendElement.setAttribute('aria-label', messageLocalization.format('vizChart-legendLabel'));
    legendElement.setAttribute('aria-description', messageLocalization.format('vizChart-legendInstructions'));

    this.legendItemIndex = Math.min(this.legendItemIndex, items.length - 1);
    items.forEach((item, index) => {
      const itemElement = item.group.element;
      itemElement.setAttribute('role', 'button');
      itemElement.setAttribute('tabindex', index === this.legendItemIndex ? '0' : '-1');
      itemElement.setAttribute('aria-label', item.label.attr('text') ?? '');
      $(itemElement).css('outline', 'none');
      const description = joinPhrases([
        legend.describeItem?.(item),
        legend.isItemVisible(item) ? undefined : messageLocalization.format('vizChart-hidden'),
      ]);
      if (description) {
        itemElement.setAttribute('aria-description', description);
      } else {
        itemElement.removeAttribute('aria-description');
      }
    });
  }

  private releaseLegend(): void {
    if (!this.legendElement) {
      return;
    }
    removeAttributes(this.legendElement, LEGEND_ATTRIBUTES);
    this.legendElement.querySelectorAll('[role="button"]').forEach((itemElement) => {
      removeAttributes(itemElement, LEGEND_ITEM_ATTRIBUTES);
      $(itemElement).css('outline', '');
    });
    this.legendElement = null;
  }

  private getLegendItems(): LegendItemView[] {
    const items = (this.widget._legend?._items ?? []) as LegendItemView[];
    return items.filter((item) => item.group?.element?.isConnected);
  }

  private findLegendItemIndex(target: unknown): number {
    if (!this.legendElement || !target) {
      return -1;
    }
    return this.getLegendItems().findIndex((item) => item.group.element === target);
  }

  private handleLegendKeyDown(
    event: EngineEvent,
    keyboardEvent: KeyboardEvent,
    index: number,
  ): void {
    const lastIndex = this.getLegendItems().length - 1;
    switch (normalizeKeyName(keyboardEvent)) {
      case 'rightArrow':
      case 'downArrow':
        event.preventDefault();
        this.moveLegendFocus(Math.min(index + 1, lastIndex));
        break;
      case 'leftArrow':
      case 'upArrow':
        event.preventDefault();
        this.moveLegendFocus(Math.max(index - 1, 0));
        break;
      case 'home':
        event.preventDefault();
        this.moveLegendFocus(0);
        break;
      case 'end':
        event.preventDefault();
        this.moveLegendFocus(lastIndex);
        break;
      case 'enter':
      case 'space':
        event.preventDefault();
        this.activateLegendItem(event, index);
        break;
      case 'escape':
        event.preventDefault();
        this.getInteractiveLegend()?.clearHover();
        this.removeFocusRing();
        break;
      default:
        break;
    }
  }

  private activateLegendItem(event: EngineEvent, index: number): void {
    const item = this.getLegendItems()[index];
    this.legendItemIndex = index;
    this.getInteractiveLegend()?.activateItem(item, event);

    if (isFocusLost()) {
      this.moveLegendFocus(this.legendItemIndex);
    }
  }

  private moveLegendFocus(index: number): void {
    const items = this.getLegendItems();
    const item = items[index];
    if (!item) {
      return;
    }
    this.legendItemIndex = index;
    items.forEach((legendItem, itemIndex) => {
      legendItem.group.element.setAttribute('tabindex', itemIndex === index ? '0' : '-1');
    });
    (item.group.element as SVGElement).focus();
  }

  private showLegendItemFocus(index: number): void {
    const item = this.getLegendItems()[index];
    if (!item) {
      return;
    }
    this.legendItemIndex = index;
    const rect = this.getRootRelativeRect(item.group.element);
    this.getInteractiveLegend()?.hoverItem(item, rect);
    const group = this.createFocusRingGroup();
    drawRectFocusRing(this.getRenderer(), group, rect, this.getFocusRingColors());
  }
}
