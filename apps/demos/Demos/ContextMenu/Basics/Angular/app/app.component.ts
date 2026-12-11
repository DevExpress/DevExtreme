import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import notify from 'devextreme/ui/notify';
import { DxContextMenuModule, type DxContextMenuTypes } from 'devextreme-angular/ui/context-menu';

if (!document.location.host.includes('localhost')) {
  enableProdMode();
}

interface ContextMenuItem {
  text: string;

  items?: ContextMenuItem[];
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxContextMenuModule,
  ],
})
export class AppComponent {
  readonly items: ContextMenuItem[] = [{
    text: 'Share',
    items: [
      { text: 'Facebook' },
      { text: 'Twitter' }],
  },
  { text: 'Download' },
  { text: 'Comment' },
  { text: 'Favorite' },
  ];

  itemClick({ itemData }: DxContextMenuTypes.ItemClickEvent<ContextMenuItem>): void {
    if (itemData && !itemData.items) {
      notify(`The "${itemData.text}" item was clicked`, 'success', 1500);
    }
  }
}

bootstrapApplication(AppComponent);
