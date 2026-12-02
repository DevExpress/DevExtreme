import { Component, enableProdMode, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { DxChartModule } from 'devextreme-angular';

import type { DxChartTypes } from 'devextreme-angular/ui/chart';
import type { LegendItem } from 'devextreme-angular/common/charts';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [DxChartModule],
})

export class AppComponent {
  readonly dataSource = inject(Service).getData();

  readonly markerPath: Record<string, string> = {
    'Original Signal': 'M 0 8 C 2 4 7 4 9.5 8 C 11 12 16 12 18 8 L 18 10 C 16 14 11 14 8.5 10 C 7 6 2 6 0 10 Z',
    'Noisy Signal': 'M 18 8 L 12 12 L 7 3 L 0 7.4 L 0 10 L 6 6 L 11 15 L 18 10.6 Z',
  };

  getMarkerPath(name: string) {
    return this.markerPath[name];
  }

  getMarkerColor(item: LegendItem) {
    return item.series?.isVisible() ? item.marker?.fill : '#888';
  }

  onLegendClick(e: DxChartTypes.LegendClickEvent) {
    e.target.isVisible() ? e.target.hide() : e.target.show();
  }
}

bootstrapApplication(AppComponent);
