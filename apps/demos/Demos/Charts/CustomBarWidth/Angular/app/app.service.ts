import { Injectable } from '@angular/core';

export interface OilProduction {
  state: string;

  year1990: number;

  year2000: number;

  year2010: number;

  year2020: number;

  year2021: number;

  year2022: number;
}

const oilProductionData: OilProduction[] = [{
  state: 'Saudi Arabia',
  year1990: 339,
  year2000: 404,
  year2010: 462,
  year2020: 498,
  year2021: 515,
  year2022: 602,
}, {
  state: 'USA',
  year1990: 410,
  year2000: 303,
  year2010: 333,
  year2020: 712,
  year2021: 711,
  year2022: 762,
}, {
  state: 'Canada',
  year1990: 92,
  year2000: 126,
  year2010: 161,
  year2020: 252,
  year2021: 267,
  year2022: 274,
}, {
  state: 'Mexico',
  year1990: 151,
  year2000: 172,
  year2010: 146,
  year2020: 85,
  year2021: 97,
  year2022: 95,
}, {
  state: 'Brazil',
  year1990: 33,
  year2000: 63,
  year2010: 109,
  year2020: 155,
  year2021: 153,
  year2022: 165,
}];

@Injectable()
export class Service {
  getOilProductionData(): OilProduction[] {
    return oilProductionData;
  }
}
