import messageLocalization from '@ts/core/localization/message';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { drawRectFocusRing, fitFocusRingBox } from '@ts/viz/core/focus_ring';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import type { OutlinedGraphic } from '@ts/viz/core/keyboard_navigation';
import {
  describePosition,
  joinPhrases,
  joinSentences,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type Node from '@ts/viz/tree_map/node';

const NAVIGATION_KEYS = ['leftArrow', 'rightArrow', 'upArrow', 'downArrow', 'home', 'end'];

export class TreeMapKeyboardNavigation extends ItemKeyboardNavigation<Node> {
  private focusedPath: number[] = [];

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizTreeMap-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizTreeMap-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizTreeMap-instructions');
  }

  private getTopNode(): Node {
    return this.widget._topNode as Node;
  }

  private getDrawnChildren(node: Node): Node[] {
    if (!node.isNode?.()) {
      return [];
    }
    const isGroupInteractive = Boolean(this.widget._getOption('interactWithGroup', true))
      && node.isActive();
    return node.nodes.filter((child) => !isGroupInteractive || child.isNode());
  }

  private getSiblings(node: Node): Node[] {
    return this.getDrawnChildren(node.parent as Node);
  }

  private isDrawn(node: Node): boolean {
    const topNode = this.getTopNode();
    let current = node;
    while (current !== topNode) {
      const parent = current.parent as Node;
      if (!this.getDrawnChildren(parent).includes(current)) {
        return false;
      }
      current = parent;
    }
    return node !== topNode;
  }

  private getPathTo(node: Node): number[] {
    const topNode = this.getTopNode();
    const path: number[] = [];
    for (let current = node; current !== topNode; current = current.parent as Node) {
      path.unshift(this.getSiblings(current).indexOf(current));
    }
    return path;
  }

  private findNodeByPath(path: number[]): Node | null {
    let found: Node | null = null;
    let current = this.getTopNode();
    for (const index of path) {
      const children = this.getDrawnChildren(current);
      if (!children.length) {
        break;
      }
      current = children[Math.min(index, children.length - 1)];
      found = current;
    }
    return found;
  }

  protected isNavigationKey(keyName: string): boolean {
    return NAVIGATION_KEYS.includes(keyName);
  }

  protected getFirstItem(): Node | undefined {
    return this.getDrawnChildren(this.getTopNode())[0];
  }

  protected getNextItem(current: Node, keyName: string): Node | undefined {
    const siblings = this.getSiblings(current);
    const index = siblings.indexOf(current);
    switch (keyName) {
      case 'downArrow':
        return siblings[Math.min(index + 1, siblings.length - 1)];
      case 'upArrow':
        return siblings[Math.max(index - 1, 0)];
      case 'home':
        return siblings[0];
      case 'end':
        return siblings[siblings.length - 1];
      case 'rightArrow':
        return this.getDrawnChildren(current)[0] ?? current;
      case 'leftArrow':
        return current.parent === this.getTopNode() ? current : current.parent as Node;
      default:
        return undefined;
    }
  }

  protected restoreFocusedItem(): Node | null {
    const { focusedItem } = this;
    if (focusedItem && (this.widget._nodes as Node[]).includes(focusedItem)) {
      return this.isDrawn(focusedItem) ? focusedItem : this.getFirstItem() ?? null;
    }
    return this.findNodeByPath(this.focusedPath);
  }

  protected showItem(item: Node): void {
    this.focusedPath = this.getPathTo(item);
    item.proxy.setHover();
    if (this.widget._tooltip.isEnabled()) {
      item.proxy.showTooltip();
    }
  }

  protected hideItem(): void {
    this.widget.clearHover();
    this.widget.hideTooltip();
  }

  protected drawItemFocusRing(item: Node, group: SvgElementInstance): void {
    const tile = (item.isNode() ? item.tile.outer : item.tile) as OutlinedGraphic;
    drawRectFocusRing(
      this.getRenderer(),
      group,
      fitFocusRingBox(this.getGraphicBox(tile), this.widget._canvas),
      this.getFocusRingColors(),
    );
  }

  protected activateItem(item: Node, event: EngineEvent): void {
    this.widget._eventTrigger('click', { node: item.proxy, event });
  }

  protected describeItem(item: Node): string {
    return joinPhrases([
      item.proxy.label(),
      this.formatValue(item.value),
      item.isNode() ? messageLocalization.format('vizTreeMap-groupOf', item.nodes.length) : undefined,
      item.proxy.isSelected() ? messageLocalization.format('vizChart-selected') : undefined,
      describePosition(this.getSiblings(item), item),
    ]);
  }

  protected describeWidget(): string {
    return joinSentences([
      this.getTitle(),
      messageLocalization.format('vizTreeMap-tileCount', this.getDrawnChildren(this.getTopNode()).length),
    ]);
  }
}
