import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxChartModule } from 'devextreme-angular';
import type { LegendItem as LegendItemBase } from 'devextreme-angular/common/charts';
import { Service } from './app.service';

type LegendItem = LegendItemBase & { series?: { stack?: string } };

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxChartModule,
  ],
})
export class AppComponent {
  readonly populationData = inject(Service).getPopulationData();

  customizeItems(items: LegendItem[]) {
    const sortedItems: LegendItem[] = [];

    items.forEach((item) => {
      const startIndex = item.series?.stack === 'male' ? 0 : 3;
      sortedItems.splice(startIndex, 0, item);
    });
    return sortedItems;
  }
}

bootstrapApplication(AppComponent);
