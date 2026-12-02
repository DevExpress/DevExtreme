import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal,
} from '@angular/core';
import { DxCheckBoxModule } from 'devextreme-angular';
import { Workbook } from 'devextreme-exceljs-fork';
import type { WorksheetViewFrozen } from 'devextreme-exceljs-fork';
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
  preserveWhitespaces: true,
  imports: [
    DxPivotGridModule,
    DxCheckBoxModule,
  ],
})

export class AppComponent {
  readonly dataSource: DataSourceConfig = {
    fields: [{
      caption: 'Region',
      width: 120,
      dataField: 'region',
      area: 'row',
      expanded: true,
    }, {
      caption: 'City',
      dataField: 'city',
      width: 150,
      area: 'row',
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
      filterValues: [[2023], [2024], [2025]],
      expanded: false,
    }, {
      caption: 'Sales',
      dataField: 'amount',
      dataType: 'number',
      summaryType: 'sum',
      format: 'currency',
      area: 'data',
    }, {
      caption: 'Country',
      dataField: 'country',
      area: 'filter',
    }],
    store: inject(Service).getSales(),
  };

  readonly exportDataFieldHeaders = signal(false);

  readonly exportRowFieldHeaders = signal(false);

  readonly exportColumnFieldHeaders = signal(false);

  readonly exportFilterFieldHeaders = signal(false);

  onExporting(e: DxPivotGridTypes.ExportingEvent) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Sales');

    worksheet.columns = [
      { width: 30 }, { width: 20 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 30 },
    ];

    exportPivotGrid({
      component: e.component,
      worksheet,
      topLeftCell: { row: 4, column: 1 },
      keepColumnWidths: false,
      exportDataFieldHeaders: this.exportDataFieldHeaders(),
      exportRowFieldHeaders: this.exportRowFieldHeaders(),
      exportColumnFieldHeaders: this.exportColumnFieldHeaders(),
      exportFilterFieldHeaders: this.exportFilterFieldHeaders(),
    }).then((cellRange) => {
      // Header
      const headerRow = worksheet.getRow(2);
      headerRow.height = 30;

      const columnFromIndex = ((worksheet.views[0] as WorksheetViewFrozen).xSplit ?? 0) + 1;
      const columnToIndex = columnFromIndex + 3;
      worksheet.mergeCells(2, columnFromIndex, 2, columnToIndex);
      const headerCell = headerRow.getCell(columnFromIndex);
      headerCell.value = 'Sales Amount by Region';
      headerCell.font = { name: 'Segoe UI Light', size: 22, bold: true };
      headerCell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      // Footer
      const footerRowIndex = (cellRange.to?.row ?? 0) + 2;
      const footerCell = worksheet.getRow(footerRowIndex).getCell(cellRange.to?.column ?? 0);
      footerCell.value = 'www.wikipedia.org';
      footerCell.font = { color: { argb: 'BFBFBF' }, italic: true };
      footerCell.alignment = { horizontal: 'right' };
    }).then(() => {
      workbook.xlsx.writeBuffer().then((buffer) => {
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Sales.xlsx');
      });
    });
  }
}

bootstrapApplication(AppComponent);
