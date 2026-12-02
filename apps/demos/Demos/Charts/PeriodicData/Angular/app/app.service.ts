import { Injectable } from '@angular/core';

export interface Coordinate {
  arg: number;

  val: number;
}

const coordinates: Coordinate[] = [{
  arg: 0,
  val: 0,
}, {
  arg: 720,
  val: 2,
}];

@Injectable()
export class Service {
  getCoordinates(): Coordinate[] {
    return coordinates;
  }
}
