import type { Column } from 'devextreme/ui/data_grid';
import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';

const generateTestData = (
  rowCount: number,
): { dataA: string; dataB: string; dataC: string; dataD: string }[] => new Array(rowCount)
  .fill(null)
  .map((_, idx) => ({
    dataA: `A_${idx}`,
    dataB: `B_${idx}`,
    dataC: `C_${idx}`,
    dataD: `D_${idx}`,
  }));

const FIRST_COLUMNS: [string, (string | Column)[]][] = [
  ['usual', ['dataA', 'dataB']],
  ['fixed', [{ dataField: 'dataA', fixed: true }, { dataField: 'dataB', fixed: true }]],
];

const SECOND_COLUMNS: [string, (string | Column)[]][] = [
  ['usual', ['dataC', 'dataD']],
  ['band', [{ caption: 'Band column', columns: ['dataC', 'dataD'] }]],
];

const SCROLLINGS = [
  ['usual', undefined],
  ['virtual', { columnRenderingMode: 'virtual', rowRenderingMode: 'virtual' }],
] as const;

test.describe('Header Filter T1163100 change filter icon', () => {
  test('Should change filter row icon', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const [firstColumnsName, firstColumns] of FIRST_COLUMNS) {
      for (const [secondColumnsName, secondColumns] of SECOND_COLUMNS) {
        for (const [scrollingName, scrolling] of SCROLLINGS) {
          await test.step(`columns ${firstColumnsName} ${secondColumnsName}, scrolling ${scrollingName}`, async () => {
            await disposeWidget(page);
            await createWidget(page, 'dxDataGrid', {
              dataSource: generateTestData(25),
              filterRow: {
                visible: true,
              },
              columnFixing: {
                // @ts-expect-error private option
                legacyMode: true,
              },
              columns: [
                ...firstColumns,
                ...secondColumns,
              ],
              scrolling,
            });

            for (let columnIdx = 0; columnIdx < 4; columnIdx += 1) {
              const filterCell = dataGrid.getFilterCell(columnIdx);
              await filterCell.menuButton.click();
              await filterCell.menu.getItemByText('Starts with').click();
            }

            await testScreenshot(
              page,
              `T1163100_change-icon_columns-${firstColumnsName}-${secondColumnsName}_scrolling-${scrollingName}.png`,
              { element: dataGrid.element },
            );
          });
        }
      }
    }
  });
});
