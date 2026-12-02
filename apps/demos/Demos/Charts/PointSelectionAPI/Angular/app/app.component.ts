import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxChartModule } from 'devextreme-angular/ui/chart';
import type { DxChartTypes } from 'devextreme-angular/ui/chart';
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
    DxChartModule,
  ],
})
export class AppComponent {
  readonly catBreedsData = inject(Service).getCatBreedsData();

  done(e: DxChartTypes.DoneEvent) {
    e.component.getSeriesByPos(0).getPointsByArg('Siamese')[0].select();
  }

  pointClick(e: DxChartTypes.PointClickEvent) {
    const point = e.target;
    if (point.isSelected()) {
      point.clearSelection();
    } else {
      point.select();
    }
  }
}

bootstrapApplication(AppComponent);
