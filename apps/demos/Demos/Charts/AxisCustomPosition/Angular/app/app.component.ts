import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal,
} from '@angular/core';
import { DxChartModule, DxNumberBoxModule } from 'devextreme-angular';

import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  providers: [Service],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  preserveWhitespaces: true,
  imports: [
    DxChartModule,
    DxNumberBoxModule,
  ],
})
export class AppComponent {
  readonly dataSource = inject(Service).generateDataSource();

  readonly argumentCustomPosition = signal(0);

  readonly argumentOffset = signal(0);

  readonly valueCustomPosition = signal(0);

  readonly valueOffset = signal(0);
}

bootstrapApplication(AppComponent);
