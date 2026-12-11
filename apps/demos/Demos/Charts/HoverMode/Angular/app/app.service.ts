import { Injectable } from '@angular/core';

export interface GrossProduct {
  state: string;

  year2016: number;

  year2020: number;

  year2024: number;
}

const grossProductData: GrossProduct[] = [{
  state: 'Illinois',
  year2016: 791,
  year2020: 874,
  year2024: 1130,
}, {
  state: 'Indiana',
  year2016: 317,
  year2020: 352,
  year2024: 480,
}, {
  state: 'Michigan',
  year2016: 469,
  year2020: 516,
  year2024: 705,
}, {
  state: 'Ohio',
  year2016: 626,
  year2020: 698,
  year2024: 930,
}, {
  state: 'Wisconsin',
  year2016: 296,
  year2020: 324,
  year2024: 430,
}];

@Injectable()
export class Service {
  getGrossProductData(): GrossProduct[] {
    return grossProductData;
  }
}
