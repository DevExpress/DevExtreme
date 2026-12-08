import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxCardViewModule } from 'devextreme-angular/ui/card-view';
import type { DxCardViewTypes } from 'devextreme-angular/ui/card-view';
import type { DataSourceOptions } from 'devextreme-angular/common/data';
import { Service } from './app.service';
import type { Order } from './app.service';

interface HeaderFilterDataResult {
  text: string;
  value: string;
}

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

function getOrderDay(rowData: Order) {
  return new Date(rowData.OrderDate).getDay();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  providers: [Service],
  imports: [
    DxCardViewModule,
  ],
})
export class AppComponent {
  orderDateHeaderFilterDataSource(data: { dataSource: DataSourceOptions<HeaderFilterDataResult> | null }) {
    if (data.dataSource) {
      data.dataSource.postProcess = (results: HeaderFilterDataResult[]) => {
        results.push({
          text: 'Weekends',
          value: 'weekends',
        });
        return results;
      };
    }
  }

  readonly saleAmountHeaderFilterDataSource = [
    {
      text: 'Less than $3000',
      value: ['SaleAmount', '<', 3000],
    },
    {
      text: '$3000 - $5000',
      value: [
        ['SaleAmount', '>=', 3000],
        ['SaleAmount', '<', 5000],
      ],
    },
    {
      text: '$5000 - $10000',
      value: [
        ['SaleAmount', '>=', 5000],
        ['SaleAmount', '<', 10000],
      ],
    },
    {
      text: '$10000 - $20000',
      value: [
        ['SaleAmount', '>=', 10000],
        ['SaleAmount', '<', 20000],
      ],
    },
    {
      text: 'Greater than $20000',
      value: ['SaleAmount', '>=', 20000],
    },
  ];

  calculateOrderDateFilterExpression(this: DxCardViewTypes.Column, value: string, selectedFilterOperations: string | null, target: string) {
    if (value === 'weekends') {
      return [[getOrderDay, '=', 0], 'or', [getOrderDay, '=', 6]];
    }
    return this.defaultCalculateFilterExpression(value, selectedFilterOperations, target);
  }

  readonly orders = inject(Service).getOrders();
}

bootstrapApplication(AppComponent);
