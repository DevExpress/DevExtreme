import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxChartModule, DxSelectBoxModule } from 'devextreme-angular';
import type { SeriesType } from 'devextreme-angular/common/charts';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  preserveWhitespaces: true,
  imports: [
    DxChartModule,
    DxSelectBoxModule,
  ],
})
export class AppComponent {
  readonly corporationsInfo = inject(Service).getCorporationsInfo();

  readonly types: SeriesType[] = ['splinearea', 'stackedsplinearea', 'fullstackedsplinearea'];
}

bootstrapApplication(AppComponent);
