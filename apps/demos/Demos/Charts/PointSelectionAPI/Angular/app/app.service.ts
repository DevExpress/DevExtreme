import { Injectable } from '@angular/core';

export interface CatBreed {
  breed: string;

  count: number;
}

const catBreeds: CatBreed[] = [{
  breed: 'Domestic Shorthair',
  count: 62942,
}, {
  breed: 'American Shorthair',
  count: 38287,
}, {
  breed: 'Domestic Medium Hair',
  count: 15652,
}, {
  breed: 'Domestic Long Hair',
  count: 13670,
}, {
  breed: 'Siamese',
  count: 13377,
}, {
  breed: 'Maine Coon',
  count: 11254,
}, {
  breed: 'Persian',
  count: 7198,
}, {
  breed: 'Russian Blue',
  count: 3569,
}, {
  breed: 'Himalayan',
  count: 3755,
}, {
  breed: 'Ragdoll',
  count: 3426,
}, {
  breed: 'Bengal',
  count: 2966,
}, {
  breed: 'Manx',
  count: 2391,
}, {
  breed: 'British Shorthair',
  count: 2329,
}, {
  breed: 'Norwegian Forest Cat',
  count: 1817,
}, {
  breed: 'Bombay',
  count: 1486,
}];

@Injectable()
export class Service {
  getCatBreedsData(): CatBreed[] {
    return catBreeds;
  }
}
