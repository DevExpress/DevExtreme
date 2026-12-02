import {
  Injectable,
} from '@angular/core';

export interface InflationEntry {
  date: Date;

  val2024: number;

  val2025: number;
}

const inflationEntries: InflationEntry[] = [{
  date: new Date(2024, 0, 1),
  val2024: 1.63,
  val2025: 2.63,
}, {
  date: new Date(2024, 1, 1),
  val2024: 2.11,
  val2025: 2.14,
}, {
  date: new Date(2024, 2, 1),
  val2024: 2.68,
  val2025: 2.31,
}, {
  date: new Date(2024, 3, 1),
  val2024: 3.16,
  val2025: 2.24,
}, {
  date: new Date(2024, 4, 1),
  val2024: 3.57,
  val2025: 2.02,
}, {
  date: new Date(2024, 5, 1),
  val2024: 3.56,
  val2025: 1.05,
}, {
  date: new Date(2024, 6, 1),
  val2024: 3.63,
  val2025: 1.24,
}, {
  date: new Date(2024, 7, 1),
  val2024: 3.77,
  val2025: 1.15,
}, {
  date: new Date(2024, 8, 1),
  val2024: 3.87,
  val2025: 1.14,
}, {
  date: new Date(2024, 9, 1),
  val2024: 3.53,
  val2025: 1.17,
}, {
  date: new Date(2024, 10, 1),
  val2024: 3.39,
  val2025: 1.14,
}, {
  date: new Date(2024, 11, 1),
  val2024: 2.96,
  val2025: 1.50,
}];

@Injectable()
export class Service {
  getInflationData(): InflationEntry[] {
    return inflationEntries;
  }
}
