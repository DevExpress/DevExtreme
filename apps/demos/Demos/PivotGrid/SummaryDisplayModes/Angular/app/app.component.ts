import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxPivotGridModule } from 'devextreme-angular';
import PivotGridDataSource from 'devextreme/ui/pivot_grid/data_source';
import type { Field } from 'devextreme/ui/pivot_grid/data_source';
import type { DxPivotGridTypes } from 'devextreme-angular/ui/pivot-grid';
import { Service } from './app.service';

type FieldWithIndex = Field & {
  index: number;
};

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
  readonly pivotGridDataSource = new PivotGridDataSource({
    fields: [{
      caption: 'Region',
      width: 120,
      dataField: 'region',
      area: 'row',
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
      groupInterval: 'year',
      expanded: true,
    }, {
      caption: 'Relative Sales',
      dataField: 'amount',
      dataType: 'number',
      summaryType: 'sum',
      area: 'data',
      summaryDisplayMode: 'percentOfColumnGrandTotal',
    }],
    store: inject(Service).getSales(),
  });

  private readonly summaryDisplayModes = [
    { text: 'None', value: 'none' },
    { text: 'Absolute Variation', value: 'absoluteVariation' },
    { text: 'Percent Variation', value: 'percentVariation' },
    { text: 'Percent of Column Total', value: 'percentOfColumnTotal' },
    { text: 'Percent of Row Total', value: 'percentOfRowTotal' },
    { text: 'Percent of Column Grand Total', value: 'percentOfColumnGrandTotal' },
    { text: 'Percent of Row Grand Total', value: 'percentOfRowGrandTotal' },
    { text: 'Percent of Grand Total', value: 'percentOfGrandTotal' },
  ];

  prepareContextMenu(e: DxPivotGridTypes.ContextMenuPreparingEvent) {
    const field = e.field as FieldWithIndex | undefined;
    const { items } = e;

    if (field?.dataField === 'amount' && items) {
      this.summaryDisplayModes.forEach((mode) => {
        items.push({
          text: mode.text,
          selected: field.summaryDisplayMode === mode.value,
          onItemClick: () => {
            let format: string | undefined;
            const caption = mode.value === 'none' ? 'Total Sales' : 'Relative Sales';

            if (mode.value === 'none' || mode.value === 'absoluteVariation') {
              format = 'currency';
            }
            this.pivotGridDataSource.field(field.index, {
              summaryDisplayMode: mode.value,
              format,
              caption,
            });

            this.pivotGridDataSource.load();
          },
        });
      });
    }
  }
}

bootstrapApplication(AppComponent);
