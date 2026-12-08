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

const borderConfigs = [
  {
    showColumnLines: true,
    showBorders: true,
  }, {
    showColumnLines: false,
    showBorders: true,
  }, {
    showColumnLines: false,
    showBorders: false,
  }, {
    showColumnLines: true,
    showBorders: false,
  },
];

export const matrixConfigs: MatrixConfig[] = borderConfigs.flatMap((borderConfig) => [true, false]
  .map((rtlEnabled) => ({ ...borderConfig, rtlEnabled })));
