import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxPieChartModule } from 'devextreme-angular';
import type { DxPieChartComponent, DxPieChartTypes } from 'devextreme-angular/ui/pie-chart';
import { DecimalPipe } from '@angular/common';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxPieChartModule,
  ],
})

export class AppComponent {
  readonly service = inject(Service);

  readonly countries = new Set(this.service.getData().map((item) => item.country));

  readonly pipe = new DecimalPipe('en-US');

  customizeLabel(e: DxPieChartTypes.PointInfo) {
    return `${e.argumentText}\n${e.valueText}`;
  }

  calculateTotal(pieChart: DxPieChartComponent['instance']) {
    const totalValue = pieChart.getAllSeries()[0].getVisiblePoints().reduce((s, p) => s + Number(p.originalValue), 0);
    return this.pipe.transform(totalValue, '1.0-0');
  }

  getImagePath(country: string) {
    return `../../../../images/flags/${country.replace(/\s/, '').toLowerCase()}.svg`;
  }
}

bootstrapApplication(AppComponent);
