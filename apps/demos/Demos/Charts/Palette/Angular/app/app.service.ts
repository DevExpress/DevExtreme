import { Injectable } from '@angular/core';
import type { Palette, PaletteExtensionMode } from 'devextreme-angular/common/charts';

export interface DataItem {
  arg: string;

  val: number;
}

@Injectable()
export class Service {
  getData(): DataItem[] {
    return new Array(20).fill(1).map((val, index) => ({
      arg: `Item${index}`,
      val,
    }));
  }

  getPaletteCollection(): Palette[] {
    return ['Material', 'Fluent Next', 'Soft Pastel', 'Harmony Light', 'Pastel', 'Bright', 'Soft', 'Ocean', 'Office', 'Vintage', 'Violet', 'Carmine', 'Dark Moon', 'Soft Blue', 'Dark Violet', 'Green Mist'];
  }

  getPaletteExtensionModes(): PaletteExtensionMode[] {
    return ['alternate', 'blend', 'extrapolate'];
  }
}
