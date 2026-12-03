import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxPieChartModule } from 'devextreme-angular';
import type { DxPieChartTypes } from 'devextreme-angular/ui/pie-chart';
import { Service } from './app.service';

type PiePoint = DxPieChartTypes.PointClickEvent['target'];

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
  readonly areas = inject(Service).getAreas();

  pointClickHandler(e: DxPieChartTypes.PointClickEvent) {
    this.toggleVisibility(e.target);
  }

  legendClickHandler(e: DxPieChartTypes.LegendClickEvent) {
    const arg = e.target;
    const item = e.component.getAllSeries()[0].getPointsByArg(arg)[0] as PiePoint;

    this.toggleVisibility(item);
  }

  toggleVisibility(item: PiePoint) {
    if (item.isVisible()) {
      item.hide();
    } else {
      item.show();
    }
  }
}

bootstrapApplication(AppComponent);
