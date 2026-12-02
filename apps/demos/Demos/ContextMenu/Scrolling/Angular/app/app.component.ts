import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import notify from 'devextreme/ui/notify'; // Import notify correctly
import { DxContextMenuModule, type DxContextMenuTypes } from 'devextreme-angular/ui/context-menu';

import { Service, type ContextMenuItems } from './app.service';

if (!document.location.host.includes('localhost')) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  providers: [Service],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxContextMenuModule,
  ],
})
export class AppComponent {
  readonly items = inject(Service).getMenuItems();

  itemClick({ itemData }: DxContextMenuTypes.ItemClickEvent<ContextMenuItems>): void {
    if (itemData && !itemData.items) {
      notify(`The "${itemData.text}" item was clicked`, 'success', 1500);
    }
  }
}

bootstrapApplication(AppComponent);
