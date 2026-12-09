import messageLocalization from '@ts/core/localization/message';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { drawOutlineFocusRing, drawRectFocusRing, fitFocusRingBox } from '@ts/viz/core/focus_ring';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import {
  describePosition,
  joinPhrases,
  joinSentences,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type Link from '@ts/viz/sankey/link_item';
import Node from '@ts/viz/sankey/node_item';
import type { ConnectedLink } from '@ts/viz/sankey/sankey';

type DrawnNode = Node & { element: SvgElementInstance };

type DrawnLink = Link & { element: SvgElementInstance };

type SankeyItem = DrawnNode | DrawnLink;

const NAVIGATION_KEYS = ['leftArrow', 'rightArrow', 'upArrow', 'downArrow', 'home', 'end'];

function sumWeights(links: ConnectedLink[]): number {
  return links.reduce((sum, link) => sum + link.weight, 0);
}

export class SankeyKeyboardNavigation extends ItemKeyboardNavigation<SankeyItem> {
  private isLinkFocused = false;

  private focusedIndex = 0;

  private linkRingClip: SvgElementInstance | null = null;

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizSankey-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizSankey-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizSankey-instructions');
  }

  private getNodes(): DrawnNode[] {
    return (this.widget._nodes ?? []) as DrawnNode[];
  }

  private getLinks(): DrawnLink[] {
    return (this.widget._links ?? []) as DrawnLink[];
  }

  private getListOf(item: SankeyItem): SankeyItem[] {
    return item instanceof Node ? this.getNodes() : this.getLinks();
  }

  private getFirstLinkOf(node: DrawnNode): DrawnLink | undefined {
    const [connected] = [...node.linksOut, ...node.linksIn];
    return connected ? this.getLinks()[connected.index] : undefined;
  }

  private getSourceNodeOf(link: DrawnLink): DrawnNode | undefined {
    return this.getNodes().find((node) => node.label === link.connection.source);
  }

  protected isNavigationKey(keyName: string): boolean {
    return NAVIGATION_KEYS.includes(keyName);
  }

  protected getFirstItem(): SankeyItem | undefined {
    return this.getNodes()[0] ?? this.getLinks()[0];
  }

  protected getNextItem(current: SankeyItem, keyName: string): SankeyItem | undefined {
    const list = this.getListOf(current);
    const index = list.indexOf(current);
    switch (keyName) {
      case 'rightArrow':
        return list[Math.min(index + 1, list.length - 1)];
      case 'leftArrow':
        return list[Math.max(index - 1, 0)];
      case 'home':
        return list[0];
      case 'end':
        return list[list.length - 1];
      case 'downArrow':
        return current instanceof Node ? this.getFirstLinkOf(current) ?? current : current;
      case 'upArrow':
        return current instanceof Node ? current : this.getSourceNodeOf(current) ?? current;
      default:
        return undefined;
    }
  }

  protected restoreFocusedItem(): SankeyItem | null {
    const list: SankeyItem[] = this.isLinkFocused ? this.getLinks() : this.getNodes();
    return list[Math.min(this.focusedIndex, list.length - 1)] ?? null;
  }

  protected showItem(item: SankeyItem): void {
    this.isLinkFocused = !(item instanceof Node);
    this.focusedIndex = Math.max(this.getListOf(item).indexOf(item), 0);
    this.widget.clearHover();
    item.hover(true);
    if (this.widget._tooltip.isEnabled()) {
      item.showTooltip();
    }
  }

  protected hideItem(): void {
    this.widget.clearHover();
  }

  protected removeFocusRing(): void {
    super.removeFocusRing();
    this.linkRingClip?.dispose();
    this.linkRingClip = null;
  }

  protected drawItemFocusRing(item: SankeyItem, group: SvgElementInstance): void {
    const colors = this.getFocusRingColors();
    if (item instanceof Node) {
      drawRectFocusRing(
        this.getRenderer(),
        group,
        fitFocusRingBox(this.getGraphicBox(item.element), this.widget._canvas),
        colors,
      );
      return;
    }
    this.linkRingClip = drawOutlineFocusRing(
      this.getRenderer(),
      group,
      item.d,
      item.element.getBBox(),
      colors,
    );
  }

  protected activateItem(item: SankeyItem, event: EngineEvent): void {
    this.widget._eventTrigger(item instanceof Node ? 'nodeClick' : 'linkClick', { target: item, event });
  }

  protected describeItem(item: SankeyItem): string {
    if (item instanceof Node) {
      return joinPhrases([
        item.label,
        item.linksIn.length
          ? messageLocalization.format('vizSankey-incoming', this.formatValue(sumWeights(item.linksIn)))
          : undefined,
        item.linksOut.length
          ? messageLocalization.format('vizSankey-outgoing', this.formatValue(sumWeights(item.linksOut)))
          : undefined,
        describePosition(this.getNodes(), item),
      ]);
    }
    const { source, target, weight } = item.connection;
    return joinPhrases([
      messageLocalization.format('vizSankey-link', source, target),
      messageLocalization.format('vizSankey-weight', this.formatValue(weight)),
      describePosition(this.getLinks(), item),
    ]);
  }

  protected describeWidget(): string {
    return joinSentences([
      this.getTitle(),
      messageLocalization.format('vizSankey-summary', this.getNodes().length, this.getLinks().length),
    ]);
  }
}
