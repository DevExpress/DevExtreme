import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, viewChild,
} from '@angular/core';
import { DxSortableModule, type DxSortableTypes } from 'devextreme-angular/ui/sortable';
import { DxTreeViewModule, type DxTreeViewComponent, type DxTreeViewTypes } from 'devextreme-angular/ui/tree-view';
import { Service, type FileSystemItem } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

type TreeView = ReturnType<AppComponent['getTreeView']>;
interface Node extends Omit<DxTreeViewTypes.Node<FileSystemItem>, 'itemData' | 'children' | 'parent'> {
  itemData: FileSystemItem;
  children: Node[];
  parent: Node | null;
}
type Item = FileSystemItem;

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxTreeViewModule,
    DxSortableModule,
  ],
})
export class AppComponent {
  private readonly treeviewDriveC = viewChild.required<DxTreeViewComponent<FileSystemItem>>('treeviewDriveC');

  private readonly treeviewDriveD = viewChild.required<DxTreeViewComponent<FileSystemItem>>('treeviewDriveD');

  private readonly service = inject(Service);

  readonly itemsDriveC: FileSystemItem[] = this.service.getItemsDriveC();

  readonly itemsDriveD: FileSystemItem[] = this.service.getItemsDriveD();

  onDragChange(e: DxSortableTypes.DragChangeEvent): void {
    if (e.fromComponent === e.toComponent) {
      const fromNode = this.findNode(this.getTreeView(e.fromData), e.fromIndex);
      const toNode = this.findNode(this.getTreeView(e.toData), this.calculateToIndex(e));
      if (fromNode !== null && toNode !== null && this.isChildNode(fromNode, toNode)) {
        e.cancel = true;
      }
    }
  }

  onDragEnd(e: DxSortableTypes.DragEndEvent): void {
    if (e.fromComponent === e.toComponent && e.fromIndex === e.toIndex) {
      return;
    }

    const fromTreeView = this.getTreeView(e.fromData);
    const toTreeView = this.getTreeView(e.toData);

    const fromNode = this.findNode(fromTreeView, e.fromIndex);
    const toNode = this.findNode(toTreeView, this.calculateToIndex(e));

    if (fromNode === null || (e.dropInsideItem && toNode !== null && !toNode.itemData.isDirectory)) {
      return;
    }

    const fromTopVisibleNode = this.getTopVisibleNode(e.fromComponent);
    const toTopVisibleNode = this.getTopVisibleNode(e.toComponent);

    const fromItems = fromTreeView.option('items') ?? [];
    const toItems = toTreeView.option('items') ?? [];
    this.moveNode(fromNode, toNode, fromItems, toItems, e.dropInsideItem);

    fromTreeView.option('items', fromItems);
    toTreeView.option('items', toItems);
    fromTreeView.scrollToItem(fromTopVisibleNode);
    toTreeView.scrollToItem(toTopVisibleNode);
  }

  private getTreeView(driveName: string) {
    return driveName === 'driveC'
      ? this.treeviewDriveC().instance
      : this.treeviewDriveD().instance;
  }

  private calculateToIndex(e: DxSortableTypes.DragChangeEvent | DxSortableTypes.DragEndEvent): number | undefined {
    const { fromIndex, toIndex } = e;
    if (fromIndex === undefined || toIndex === undefined || e.fromComponent !== e.toComponent || e.dropInsideItem) {
      return toIndex;
    }

    return fromIndex >= toIndex
      ? toIndex
      : toIndex + 1;
  }

  private findNode(treeView: TreeView, index: number | undefined): Node | null {
    if (index === undefined) {
      return null;
    }
    const id = treeView.element().querySelectorAll('.dx-treeview-node')[index]?.getAttribute('data-item-id');
    if (id) {
      return this.findNodeById(treeView.getNodes() as Node[], id);
    }
    return null;
  }

  private findNodeById(nodes: Node[], id: string): Node | null {
    for (let i = 0; i < nodes.length; i += 1) {
      if (nodes[i].itemData.id === id) {
        return nodes[i];
      }
      if (nodes[i].children.length) {
        const node = this.findNodeById(nodes[i].children, id);
        if (node !== null) {
          return node;
        }
      }
    }
    return null;
  }

  private moveNode(fromNode: Node, toNode: Node | null, fromItems: Item[], toItems: Item[], isDropInsideItem: boolean): void {
    const fromIndex = fromItems.findIndex((item) => item.id === fromNode.itemData.id);
    fromItems.splice(fromIndex, 1);

    const toIndex = toNode === null || isDropInsideItem
      ? toItems.length
      : toItems.findIndex((item) => item.id === toNode.itemData.id);
    toItems.splice(toIndex, 0, fromNode.itemData);

    this.moveChildren(fromNode, fromItems, toItems);
    fromNode.itemData.parentId = isDropInsideItem
      ? toNode?.itemData.id
      : toNode?.itemData.parentId;
  }

  private moveChildren(node: Node, fromDataSource: Item[], toDataSource: Item[]): void {
    if (!node.itemData.isDirectory) {
      return;
    }

    node.children.forEach((child) => {
      if (child.itemData.isDirectory) {
        this.moveChildren(child, fromDataSource, toDataSource);
      }

      const fromIndex = fromDataSource.findIndex((item) => item.id === child.itemData.id);
      fromDataSource.splice(fromIndex, 1);
      toDataSource.splice(toDataSource.length, 0, child.itemData);
    });
  }

  private isChildNode(parentNode: Node, childNode: Node): boolean {
    let parent = childNode.parent;
    while (parent !== null) {
      if (parent.itemData.id === parentNode.itemData.id) {
        return true;
      }
      parent = parent.parent;
    }
    return false;
  }

  private getTopVisibleNode(component: DxSortableTypes.DragEndEvent['fromComponent']) {
    const treeViewElement = component.element();
    const treeViewTopPosition = treeViewElement.getBoundingClientRect().top;
    const nodes = treeViewElement.querySelectorAll('.dx-treeview-node');
    for (let i = 0; i < nodes.length; i += 1) {
      const nodeTopPosition = nodes[i].getBoundingClientRect().top;
      if (nodeTopPosition >= treeViewTopPosition) {
        return nodes[i];
      }
    }

    return null;
  }
}

bootstrapApplication(AppComponent);
