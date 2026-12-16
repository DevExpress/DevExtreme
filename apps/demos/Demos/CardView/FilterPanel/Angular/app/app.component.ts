import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxCardViewModule } from 'devextreme-angular/ui/card-view';
import type { DxFilterBuilderTypes } from 'devextreme-angular/ui/filter-builder';
import { Service } from './app.service';
import type { Order } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

function getOrderDay({ OrderDate }: Order): number {
  return (new Date(OrderDate)).getDay();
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
  readonly filterValue = [['Employee', '=', 'Clark Morgan'], 'and', ['DeliveryDate', 'weekends']];

  readonly customOperations: DxFilterBuilderTypes.CustomOperation[] = [{
    name: 'weekends',
    caption: 'Weekends',
    dataTypes: ['date'],
    icon: 'check',
    hasValue: false,
    calculateFilterExpression() {
      return [[getOrderDay, '=', 0], 'or', [getOrderDay, '=', 6]];
    },
  }];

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

  readonly orders = inject(Service).getOrders();
}

bootstrapApplication(AppComponent);
