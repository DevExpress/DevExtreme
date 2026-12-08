import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, signal,
} from '@angular/core';
import { DxCheckBoxModule } from 'devextreme-angular';
import PivotGridDataSource from 'devextreme/ui/pivot_grid/data_source';
import type { Field } from 'devextreme/ui/pivot_grid/data_source';
import type { Item } from 'devextreme/ui/context_menu';
import { DxPivotGridModule } from 'devextreme-angular/ui/pivot-grid';
import type { DxPivotGridTypes } from 'devextreme-angular/ui/pivot-grid';
import type { DxContextMenuTypes } from 'devextreme-angular/ui/context-menu';
import { Service } from './app.service';
import type { Sale } from './app.service';

type FieldWithIndex = Field & {
  index: number;
};

type ContextMenuItem = Item & {
  value?: string;
  onItemClick?: (e: DxContextMenuTypes.ItemClickEvent) => void;
};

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
      selector(data: Sale) {
        return `${data.city} (${data.country})`;
      },
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
    }, {
      dataField: 'sales',
      dataType: 'number',
      summaryType: 'sum',
      format: 'currency',
      area: 'data',
    }],
    store: inject(Service).getSales(),
  });

  readonly showDataFields = signal(true);

  readonly showRowFields = signal(true);

  readonly showColumnFields = signal(true);

  readonly showFilterFields = signal(true);

  contextMenuPreparing(e: DxPivotGridTypes.ContextMenuPreparingEvent) {
    const dataSource = e.component.getDataSource();
    const sourceField = e.field as FieldWithIndex | undefined;

    if (sourceField && e.items) {
      if (!sourceField.groupName || sourceField.groupIndex === 0) {
        e.items.push({
          text: 'Hide field',
          onItemClick() {
            let fieldIndex: number;

            if (sourceField.groupName && sourceField.area !== undefined && sourceField.areaIndex !== undefined) {
              fieldIndex = (dataSource.getAreaFields(sourceField.area, true)[sourceField.areaIndex] as FieldWithIndex).index;
            } else {
              fieldIndex = sourceField.index;
            }

            dataSource.field(fieldIndex, {
              area: null,
            });
            dataSource.load();
          },
        });
      }

      if (sourceField.dataType === 'number') {
        const setSummaryType = function (args: DxContextMenuTypes.ItemClickEvent) {
          dataSource.field(sourceField.index, {
            summaryType: (args.itemData as ContextMenuItem).value,
          });

          dataSource.load();
        };
        const menuItems: ContextMenuItem[] = [];

        e.items.push({ text: 'Summary Type', items: menuItems });

        for (const summaryType of ['Sum', 'Avg', 'Min', 'Max']) {
          const summaryTypeValue = summaryType.toLowerCase();

          menuItems.push({
            text: summaryType,
            value: summaryType.toLowerCase(),
            onItemClick: setSummaryType,
            selected: sourceField.summaryType === summaryTypeValue,
          });
        }
      }
    }
  }
}

bootstrapApplication(AppComponent);
