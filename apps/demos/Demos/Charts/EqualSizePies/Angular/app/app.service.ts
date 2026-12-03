import {
  Injectable,
} from '@angular/core';

import type { Palette } from 'devextreme-angular/common/charts';

interface Area {
  name: string;

  area: number;
}

export interface PieOptions {
  title: string;

  palette: Palette;

  dataSource: Area[];
}

const countries: Area[] = [{
  name: 'Russia',
  area: 0.12,
}, {
  name: 'Canada',
  area: 0.07,
}, {
  name: 'USA',
  area: 0.07,
}, {
  name: 'China',
  area: 0.07,
}, {
  name: 'Brazil',
  area: 0.06,
}, {
  name: 'Australia',
  area: 0.05,
}, {
  name: 'India',
  area: 0.02,
}, {
  name: 'Others',
  area: 0.55,
}];

const waterLandRatio: Area[] = [{
  name: 'Land',
  area: 0.29,
}, {
  name: 'Water',
  area: 0.71,
}];

@Injectable()
export class Service {
  getPies(): PieOptions[] {
    return [{
      title: 'Area of Countries',
      palette: 'Soft',
      dataSource: countries,
    }, {
      title: 'Water/Land Ratio',
      palette: 'Soft Pastel',
      dataSource: waterLandRatio,
    }];
  }
}
