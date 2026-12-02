import {
  Injectable,
} from '@angular/core';

export interface MedalsInfo {
  country: string;

  medals: number;
}

const medals: MedalsInfo[] = [{
  country: 'USA',
  medals: 126,
}, {
  country: 'Great Britain',
  medals: 65,
}, {
  country: 'France',
  medals: 64,
}, {
  country: 'Australia',
  medals: 53,
}, {
  country: 'Japan',
  medals: 45,
}, {
  country: 'Italy',
  medals: 40,
}, {
  country: 'Netherlands',
  medals: 34,
}, {
  country: 'Germany',
  medals: 33,
}, {
  country: 'South Korea',
  medals: 32,
}, {
  country: 'Canada',
  medals: 27,
}, {
  country: 'New Zealand',
  medals: 20,
}, {
  country: 'Hungary',
  medals: 19,
}, {
  country: 'Spain',
  medals: 18,
}, {
  country: 'Uzbekistan',
  medals: 13,
}];

@Injectable()
export class Service {
  getMedalsData(): MedalsInfo[] {
    return medals;
  }
}
