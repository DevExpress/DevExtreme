import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxPieChartModule, DxSelectBoxModule } from 'devextreme-angular';
import type { DxPieChartTypes } from 'devextreme-angular/ui/pie-chart';
import type { ShiftLabelOverlap } from 'devextreme-angular/common/charts';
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
    DxPieChartModule,
    DxSelectBoxModule,
  ],
})

export class AppComponent {
  readonly olympicMedals = inject(Service).getMedalsData();

  readonly resolveOverlappingTypes: ShiftLabelOverlap[] = ['shift', 'hide', 'none'];

  customizeLabel(arg: DxPieChartTypes.PointInfo) {
    return `${arg.argumentText} (${arg.percentText})`;
  }
}

bootstrapApplication(AppComponent);
