import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxRangeSelectorModule } from 'devextreme-angular';

import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  providers: [Service],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxRangeSelectorModule,
  ],
})
export class AppComponent {
  readonly dataSource = inject(Service).getData();

  customizeSeries(valueFromNameField: string): { color?: string } {
    return valueFromNameField === 'USA' ? { color: 'red' } : {};
  }
}

bootstrapApplication(AppComponent);
