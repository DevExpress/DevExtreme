import type { Page } from '@playwright/test';
import { expect, test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import DataGrid from '../../../../../models/dataGrid';
import { getData } from '../../../helpers/generateDataSourceData';
import { type CreateMatrixOptions, matrixConfigs } from './testMatrixConfig';

interface MatrixCase {
  width: number;
  screenshots: [string, string];
  createOptions: CreateMatrixOptions;
}

// Every config of a case runs on one page: opening the page takes most of the time of a test, and
// the shots are soft, so one run still reports every config that changed.
export const testMatrixScreenshots = async (
  page: Page,
  { width, screenshots, createOptions }: MatrixCase,
): Promise<void> => {
  for (const { showColumnLines, showBorders, rtlEnabled } of matrixConfigs) {
    const configName = `(cLines_=_${showColumnLines}_borders_=_${showBorders}_rtl_=_${rtlEnabled})`;

    await test.step(configName, async () => {
      await disposeWidget(page);
      await createWidget(page, 'dxDataGrid', createOptions, DEFAULT_SELECTOR, {
        arg: {
          dataSource: getData(5, 25),
          width,
          showColumnLines,
          showBorders,
          rtlEnabled,
          columnAutoWidth: true,
        },
      });

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

      await expect.poll(() => dataGrid.isReady()).toBe(true);

      await testScreenshot(page, `${screenshots[0]}${configName}.png`, { element: dataGrid.element });

      await dataGrid.scrollTo({ left: rtlEnabled ? 0 : 10000 });

      await testScreenshot(page, `${screenshots[1]}${configName}.png`, { element: dataGrid.element });
    });
  }
};
