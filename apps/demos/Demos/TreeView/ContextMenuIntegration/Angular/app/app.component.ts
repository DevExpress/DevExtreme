import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal, viewChild,
} from '@angular/core';
import { DxListModule } from 'devextreme-angular';
import { DxTreeViewComponent, DxTreeViewModule, type DxTreeViewTypes } from 'devextreme-angular/ui/tree-view';
import { DxContextMenuModule, DxContextMenuComponent, type DxContextMenuTypes } from 'devextreme-angular/ui/context-menu';

import { Service, type Product, type MenuItem } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxListModule,
    DxTreeViewModule,
    DxContextMenuModule,
  ],
})
export class AppComponent {
  private readonly treeView = viewChild.required<DxTreeViewComponent<Product>>(DxTreeViewComponent);

  private readonly contextMenu = viewChild.required<DxContextMenuComponent<MenuItem>>(DxContextMenuComponent);

  private readonly service = inject(Service);

  readonly products: Product[] = this.service.getProducts();

  private selectedTreeItem: Product | undefined;

  readonly logItems = signal<string[]>([]);

  readonly menuItems: MenuItem[] = this.service.getMenuItems();

  treeViewItemContextMenu(e: DxTreeViewTypes.ItemContextMenuEvent<Product>): void {
    const { itemData, node } = e;
    if (!itemData || !node) {
      return;
    }

    this.selectedTreeItem = itemData;

    const isProductItem = !itemData.items;
    const contextMenu = this.contextMenu().instance;

    contextMenu.option('items[0].visible', !isProductItem);
    contextMenu.option('items[1].visible', !isProductItem);
    contextMenu.option('items[2].visible', isProductItem);
    contextMenu.option('items[3].visible', isProductItem);
    contextMenu.option('items[0].disabled', node.expanded);
    contextMenu.option('items[1].disabled', !node.expanded);
  }

  contextMenuItemClick(e: DxContextMenuTypes.ItemClickEvent<MenuItem>): void {
    const selectedTreeItem = this.selectedTreeItem;
    if (!e.itemData || !selectedTreeItem) {
      return;
    }

    let logEntry = '';
    const treeView = this.treeView().instance;
    switch (e.itemData.id) {
      case 'expand': {
        logEntry = `The '${selectedTreeItem.text}' group was expanded`;
        treeView.expandItem(selectedTreeItem.id);
        break;
      }
      case 'collapse': {
        logEntry = `The '${selectedTreeItem.text}' group was collapsed`;
        treeView.collapseItem(selectedTreeItem.id);
        break;
      }
      case 'details': {
        logEntry = `Details about '${selectedTreeItem.text}' were displayed`;
        break;
      }
      case 'copy': {
        logEntry = `Information about '${selectedTreeItem.text}' was copied`;
        break;
      }
    }
    this.logItems.update((items) => [...items, logEntry]);
  }
}

bootstrapApplication(AppComponent);
