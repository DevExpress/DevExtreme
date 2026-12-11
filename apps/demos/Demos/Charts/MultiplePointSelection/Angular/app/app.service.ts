import { Injectable } from '@angular/core';

export interface MedalsInfo {
  country: string;

  gold: number;

  silver: number;

  bronze: number;
}

const medalsInfo: MedalsInfo[] = [{
  country: 'USA',
  gold: 40,
  silver: 44,
  bronze: 42,
}, {
  country: 'Japan',
  gold: 20,
  silver: 12,
  bronze: 13,
}, {
  country: 'Australia',
  gold: 18,
  silver: 19,
  bronze: 16,
}, {
  country: 'France',
  gold: 16,
  silver: 26,
  bronze: 22,
}, {
  country: 'Great Britain',
  gold: 14,
  silver: 22,
  bronze: 29,
}, {
  country: 'Italy',
  gold: 12,
  silver: 13,
  bronze: 15,
}];

@Injectable()
export class Service {
  getMedalsInfo(): MedalsInfo[] {
    return medalsInfo;
  }
}
