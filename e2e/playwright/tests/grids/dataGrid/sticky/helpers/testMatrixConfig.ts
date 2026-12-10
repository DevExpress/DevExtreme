import type { Properties } from 'devextreme/ui/data_grid';

export interface MatrixConfig {
  showColumnLines: boolean;
  showBorders: boolean;
  rtlEnabled: boolean;
}

export interface MatrixOptions extends MatrixConfig {
  dataSource: Record<string, string>[];
  width: number;
  columnAutoWidth: boolean;
}

// Runs in the page: customizeColumns cannot pass through the "page.evaluate" arguments.
export type CreateMatrixOptions = (options: MatrixOptions) => Properties;

export const matrixConfigs: MatrixConfig[] = [
  { showColumnLines: true, showBorders: true, rtlEnabled: false },
  { showColumnLines: false, showBorders: false, rtlEnabled: false },
  { showColumnLines: true, showBorders: false, rtlEnabled: true },
  { showColumnLines: false, showBorders: true, rtlEnabled: true },
];
