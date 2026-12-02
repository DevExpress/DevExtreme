import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver-es';
// Our demo infrastructure requires us to use 'file-saver-es'. We recommend that you use the official 'file-saver' package in your applications.
import { exportPivotGrid } from 'devextreme/excel_exporter';
import type { Options as DataSourceConfig } from 'devextreme/ui/pivot_grid/data_source';
import { DxPivotGridModule } from 'devextreme-angular/ui/pivot-grid';
import type { DxPivotGridTypes } from 'devextreme-angular/ui/pivot-grid';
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
    DxPivotGridModule,
  ],
})
export class AppComponent {
  readonly dataSource: DataSourceConfig = {
    fields: [{
      caption: 'Region',
      dataField: 'region',
      area: 'row',
      expanded: true,
    }, {
      caption: 'City',
      dataField: 'city',
      area: 'row',
      width: 150,
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
      expanded: true,
    }, {
      caption: 'Sales',
      dataField: 'amount',
      dataType: 'number',
      area: 'data',
      summaryType: 'sum',
      format: 'currency',
    }],
    store: inject(Service).getSales(),
  };

  onExporting(e: DxPivotGridTypes.ExportingEvent) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Sales');

    exportPivotGrid({
      component: e.component,
      worksheet,
    }).then(() => {
      workbook.xlsx.writeBuffer().then((buffer) => {
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Sales.xlsx');
      });
    });
  }
}

bootstrapApplication(AppComponent);
