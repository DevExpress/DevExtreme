import {
  Injectable,
} from '@angular/core';

export interface OilPrice {
  date: Date;

  aVal1: number;

  aVal2: number;

  tVal1: number;

  tVal2: number;
}

const oilPrices: OilPrice[] = [{
  date: new Date(2024, 0, 1),
  aVal1: 72,
  aVal2: 78,
  tVal1: 70,
  tVal2: 74,
}, {
  date: new Date(2024, 1, 1),
  aVal1: 74,
  aVal2: 80,
  tVal1: 73,
  tVal2: 77,
}, {
  date: new Date(2024, 2, 1),
  aVal1: 78,
  aVal2: 84,
  tVal1: 78,
  tVal2: 81,
}, {
  date: new Date(2024, 3, 1),
  aVal1: 82,
  aVal2: 90,
  tVal1: 82,
  tVal2: 85,
}, {
  date: new Date(2024, 4, 1),
  aVal1: 77,
  aVal2: 84,
  tVal1: 77,
  tVal2: 80,
}, {
  date: new Date(2024, 5, 1),
  aVal1: 76,
  aVal2: 83,
  tVal1: 78,
  tVal2: 80,
}, {
  date: new Date(2024, 6, 1),
  aVal1: 78,
  aVal2: 86,
  tVal1: 80,
  tVal2: 82,
}, {
  date: new Date(2024, 7, 1),
  aVal1: 73,
  aVal2: 81,
  tVal1: 74,
  tVal2: 77,
}, {
  date: new Date(2024, 8, 1),
  aVal1: 67,
  aVal2: 74,
  tVal1: 68,
  tVal2: 70,
}, {
  date: new Date(2024, 9, 1),
  aVal1: 69,
  aVal2: 76,
  tVal1: 70,
  tVal2: 72,
}, {
  date: new Date(2024, 10, 1),
  aVal1: 67,
  aVal2: 73,
  tVal1: 68,
  tVal2: 70,
}, {
  date: new Date(2024, 11, 1),
  aVal1: 68,
  aVal2: 74,
  tVal1: 69,
  tVal2: 71,
}];

@Injectable()
export class Service {
  getOilPrices(): OilPrice[] {
    return oilPrices;
  }
}
