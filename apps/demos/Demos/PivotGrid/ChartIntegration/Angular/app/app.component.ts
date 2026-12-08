import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, viewChild,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import {
  DxPivotGridModule,
  DxPivotGridComponent,
  DxChartModule,
  DxChartComponent,
} from 'devextreme-angular';
import type { Options as DataSourceConfig } from 'devextreme/ui/pivot_grid/data_source';
import type { DxChartTypes } from 'devextreme-angular/ui/chart';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service, CurrencyPipe],
  imports: [
    DxPivotGridModule,
    DxChartModule,
  ],
})
export class AppComponent implements AfterViewInit {
  private readonly pivotGrid = viewChild.required(DxPivotGridComponent);

  private readonly chart = viewChild.required(DxChartComponent);

  readonly pivotGridDataSource: DataSourceConfig = {
    fields: [{
      caption: 'Region',
      width: 120,
      dataField: 'region',
      area: 'row',
      sortBySummaryField: 'Total',
    }, {
      caption: 'City',
      dataField: 'city',
      width: 150,
      area: 'row',
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
    }, {
      groupName: 'date',
      groupInterval: 'month',
      visible: false,
    }, {
      caption: 'Total',
      dataField: 'amount',
      dataType: 'number',
      summaryType: 'sum',
      format: 'currency',
      area: 'data',
    }, {
      summaryType: 'count',
      area: 'data',
    }],
    store: inject(Service).getSales(),
  };

  ngAfterViewInit() {
    this.pivotGrid().instance.bindChart(this.chart().instance, {
      dataFieldsDisplayMode: 'splitPanes',
      alternateDataFields: false,
    });
  }

  readonly customizeTooltip = (args: DxChartTypes.CommonPointInfo) => {
    const valueText = (args.seriesName.indexOf('Total') !== -1)
      ? new Intl.NumberFormat('en-EN', { style: 'currency', currency: 'USD' }).format(args.originalValue as number)
      : args.originalValue;

    return {
      html: `${args.seriesName}<div class='currency'>${valueText}</div>`,
    };
  };
}

bootstrapApplication(AppComponent);
