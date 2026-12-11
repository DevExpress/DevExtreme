import { Injectable } from '@angular/core';

export interface GrossProduct {
  state: string;

  year2022: number;

  year2023: number;

  year2024: number;
}

const grossProductData: GrossProduct[] = [{
  state: 'Illinois',
  year2022: 1040,
  year2023: 1090,
  year2024: 1137,
}, {
  state: 'Indiana',
  year2022: 473,
  year2023: 505,
  year2024: 527,
}, {
  state: 'Michigan',
  year2022: 627,
  year2023: 675,
  year2024: 705,
}, {
  state: 'Ohio',
  year2022: 833,
  year2023: 890,
  year2024: 930,
}, {
  state: 'Wisconsin',
  year2022: 401,
  year2023: 415,
  year2024: 430,
}];

@Injectable()
export class Service {
  getGrossProductData(): GrossProduct[] {
    return grossProductData;
  }
}
