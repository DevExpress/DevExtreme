import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal,
} from '@angular/core';
import { DxChartModule, DxButtonModule } from 'devextreme-angular';

import type { SeriesPoint } from 'devextreme-angular/common/charts';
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
    DxButtonModule,
  ],
})

export class AppComponent {
  private readonly service = inject(Service);

  readonly dataSource = signal(this.service.filterData(''));

  readonly colors = this.service.getColors();

  readonly isFirstLevel = signal(true);

  onButtonClick() {
    if (!this.isFirstLevel()) {
      this.isFirstLevel.set(true);
      this.dataSource.set(this.service.filterData(''));
    }
  }

  onPointClick(e: DxChartTypes.PointClickEvent) {
    if (this.isFirstLevel()) {
      this.isFirstLevel.set(false);
      this.dataSource.set(this.service.filterData(String(e.target.originalArgument)));
    }
  }

  readonly customizePoint = () => ({
    color: this.colors[Number(this.isFirstLevel())],
    ...this.isFirstLevel() ? {} : {
      hoverStyle: {
        hatching: 'none',
      } as SeriesPoint['hoverStyle'],
    },
  });
}

bootstrapApplication(AppComponent);
