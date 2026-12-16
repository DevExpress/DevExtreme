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

type ColumnsVariant = [name: string, columns: (string | Column)[]];

const FIRST_COLUMNS: ColumnsVariant[] = [
  ['usual', ['dataA', 'dataB']],
  ['fixed', [{ dataField: 'dataA', fixed: true }, { dataField: 'dataB', fixed: true }]],
];

const SECOND_COLUMNS: ColumnsVariant[] = [
  ['usual', ['dataC', 'dataD']],
  ['band', [{ caption: 'Band column', columns: ['dataC', 'dataD'] }]],
];

const SCROLLING_MODES = [
  ['usual', undefined],
  ['virtual', { columnRenderingMode: 'virtual', rowRenderingMode: 'virtual' }],
] as const;

const CONFIGS = FIRST_COLUMNS.flatMap(([firstColumnsName, firstColumns]) => SECOND_COLUMNS
  .flatMap(([secondColumnsName, secondColumns]) => SCROLLING_MODES
    .map(([scrollingName, scrolling]) => ({
      title: `columns ${firstColumnsName} ${secondColumnsName}, scrolling ${scrollingName}`,
      screenshotName: `T1163100_change-icon_columns-${firstColumnsName}-${secondColumnsName}_scrolling-${scrollingName}.png`,
      columns: [...firstColumns, ...secondColumns],
      scrolling,
    }))));

test.describe('Header Filter T1163100 change filter icon', () => {
  test('Should change filter row icon', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const {
      title, screenshotName, columns, scrolling,
    } of CONFIGS) {
      await test.step(title, async () => {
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
          columns,
          scrolling,
        });

        for (let columnIdx = 0; columnIdx < 4; columnIdx += 1) {
          const filterCell = dataGrid.getFilterCell(columnIdx);
          await filterCell.menuButton.click();
          await filterCell.menu.getItemByText('Starts with').click();
        }

        await testScreenshot(page, screenshotName, { element: dataGrid.element });
      });
    }
  });
});
