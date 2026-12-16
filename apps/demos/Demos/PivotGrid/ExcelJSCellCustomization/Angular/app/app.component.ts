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

type CellData = NonNullable<DxPivotGridTypes.CellPreparedEvent['cell']>;

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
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
      width: 150,
      area: 'row',
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
    }, {
      caption: 'Sales',
      dataField: 'amount',
      dataType: 'number',
      summaryType: 'sum',
      format: 'currency',
      area: 'data',
    }],
    store: inject(Service).getSales(),
  };

  onExporting(e: DxPivotGridTypes.ExportingEvent) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Sales');

    exportPivotGrid({
      component: e.component,
      worksheet,
      customizeCell: ({ pivotCell, excelCell }) => {
        if (pivotCell && (this.isDataCell(pivotCell) || this.isTotalCell(pivotCell))) {
          const appearance = this.getConditionalAppearance(pivotCell);
          Object.assign(excelCell, this.getExcelCellFormat(appearance));
        }

        const borderStyle = { style: 'thin', color: { argb: 'FF7E7E7E' } };
        excelCell.border = {
          bottom: borderStyle,
          left: borderStyle,
          right: borderStyle,
          top: borderStyle,
        };
      },
    }).then(() => {
      workbook.xlsx.writeBuffer().then((buffer) => {
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Sales.xlsx');
      });
    });
  }

  onCellPrepared({ cell, cellElement }: DxPivotGridTypes.CellPreparedEvent) {
    if (cell && cellElement && (this.isDataCell(cell) || this.isTotalCell(cell))) {
      const appearance = this.getConditionalAppearance(cell);
      Object.assign(cellElement.style, this.getCssStyles(appearance));
    }
  }

  private isDataCell(cell: CellData) {
    return cell.rowType === 'D' && cell.columnType === 'D';
  }

  private isTotalCell(cell: CellData) {
    return (cell.type === 'T' || cell.type === 'GT' || cell.rowType === 'T' || cell.rowType === 'GT' || cell.columnType === 'T' || cell.columnType === 'GT');
  }

  private getExcelCellFormat({ fill, font, bold }: ReturnType<typeof this.getConditionalAppearance>) {
    return {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } },
      font: { color: { argb: font }, bold },
    };
  }

  private getCssStyles({ fill, font, bold }: ReturnType<typeof this.getConditionalAppearance>) {
    return {
      'background-color': `#${fill}`,
      color: `#${font}`,
      'font-weight': bold ? 'bold' : undefined,
    };
  }

  private getConditionalAppearance(cell: CellData) {
    if (this.isTotalCell(cell)) {
      return { fill: 'F2F2F2', font: '3F3F3F', bold: true };
    }

    const { value } = cell;

    if (value < 20000) {
      return { font: '9C0006', fill: 'FFC7CE', bold: false };
    }

    return (value > 50000)
      ? { font: '006100', fill: 'C6EFCE', bold: false }
      : { font: '6E4600', fill: 'FFEB9C', bold: false };
  }
}

bootstrapApplication(AppComponent);
