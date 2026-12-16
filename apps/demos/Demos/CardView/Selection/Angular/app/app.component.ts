import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal, viewChild,
} from '@angular/core';
import { DxCardViewComponent, DxCardViewModule, DxSelectBoxModule, DxCheckBoxModule } from 'devextreme-angular';
import type { SelectAllMode, SingleMultipleOrNone } from 'devextreme-angular/common';
import type { SelectionColumnDisplayMode } from 'devextreme-angular/common/grids';
import { Service } from './app.service';
import type { Employee } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxCardViewModule,
    DxSelectBoxModule,
    DxCheckBoxModule,
  ],
})
export class AppComponent {
  private readonly cardView = viewChild.required(DxCardViewComponent);

  readonly employees = inject(Service).getEmployees();

  readonly selectionMode = signal<SingleMultipleOrNone>('multiple');

  readonly allowSelectAll = signal(true);

  readonly showCheckBoxesMode = signal<SelectionColumnDisplayMode>('always');

  readonly selectAllMode = signal<SelectAllMode>('allPages');

  altExpr({ FullName }: Employee): string {
    return `Photo of ${FullName}`;
  }

  imageExpr({ FullName }: Employee): string {
    return `../../../../images/employees/new/${FullName}.jpg`;
  }

  clearSelection() {
    this.cardView().instance.clearSelection();
  }
}

bootstrapApplication(AppComponent);
