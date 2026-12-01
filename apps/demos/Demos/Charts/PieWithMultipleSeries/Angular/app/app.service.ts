import {
  Injectable,
} from '@angular/core';

export interface ExportImportEntry {
  Country: string;

  Export: number;

  Import: number;
}

const exportImportData: ExportImportEntry[] = [{
  Country: 'United States',
  Export: 2065,
  Import: 3359,
}, {
  Country: 'Germany',
  Export: 1683,
  Import: 1425,
}, {
  Country: 'Japan',
  Export: 707,
  Import: 743,
}, {
  Country: 'United Kingdom',
  Export: 513,
  Import: 816,
}, {
  Country: 'France',
  Export: 640,
  Import: 750,
}, {
  Country: 'Italy',
  Export: 674,
  Import: 615,
}, {
  Country: 'Canada',
  Export: 568,
  Import: 573,
}, {
  Country: 'India',
  Export: 443,
  Import: 702,
}, {
  Country: 'Brazil',
  Export: 337,
  Import: 278,
}];

@Injectable()
export class Service {
  getExportImportData(): ExportImportEntry[] {
    return exportImportData;
  }
}
