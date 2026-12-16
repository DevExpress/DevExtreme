import { test } from '../../../../fixtures';
import { testMatrixScreenshots } from './helpers/matrixScreenshots';
import type { CreateMatrixOptions } from './helpers/testMatrixConfig';

interface BandColumnsCase {
  title: string;
  screenshots: [string, string];
  createOptions: CreateMatrixOptions;
}

const CASES: BandColumnsCase[] = [{
  title: 'Band sticky columns: left and right positions',
  screenshots: ['band-columns-1-(case-1)', 'band-columns-2-(case-1)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.push({
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'left',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      }, {
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'right',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'Band sticky columns: left positions',
  screenshots: ['band-columns-1-(case-2)', 'band-columns-2-(case-2)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.push({
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'left',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      }, {
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'left',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'Band sticky columns: right positions',
  screenshots: ['band-columns-1-(case-3)', 'band-columns-2-(case-3)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.push({
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'right',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      }, {
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'right',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'Band sticky column with left position and unfixed band column',
  screenshots: ['band-columns-1-(case-4)', 'band-columns-2-(case-4)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.push({
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'left',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      }, {
        caption: 'Band column 2',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'Band sticky column with right position and unfixed band column',
  screenshots: ['band-columns-1-(case-5)', 'band-columns-2-(case-5)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.push({
        caption: 'Band column 1',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      }, {
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'right',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'Adjacent band sticky columns: sticky positions',
  screenshots: ['band-columns-1-(case-6)', 'band-columns-2-(case-6)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.splice(2, 0, {
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'sticky',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      });
      columns.splice(3, 0, {
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'sticky',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}, {
  title: 'First and last band sticky columns: sticky positions',
  screenshots: ['band-columns-1-(case-7)', 'band-columns-2-(case-7)'],
  createOptions: (options) => ({
    ...options,
    customizeColumns: (columns) => {
      columns.unshift({
        caption: 'Band column 1',
        fixed: true,
        fixedPosition: 'sticky',
        columns: [{
          caption: 'Nested band column 1',
          columns: [
            { dataField: 'field_11', name: 'child_1' },
            { dataField: 'field_12', name: 'child_2' },
          ],
        }, { dataField: 'field_13', name: 'child_3' }, {
          caption: 'Nested band column 2',
          columns: [
            { dataField: 'field_14', name: 'child_4' },
            { dataField: 'field_15', name: 'child_5' },
          ],
        }],
      });
      columns.push({
        caption: 'Band column 2',
        fixed: true,
        fixedPosition: 'sticky',
        columns: [
          { dataField: 'field_16', name: 'child_6' },
          {
            caption: 'Nested band column 3',
            columns: [
              { dataField: 'field_17', name: 'child_7' },
              { dataField: 'field_18', name: 'child_8' },
            ],
          },
          { dataField: 'field_19', name: 'child_9' },
        ],
      });
    },
  }),
}];

test.describe('FixedColumns', () => {
  test.use({ browserSize: [1000, 800] });

  CASES.forEach(({ title, screenshots, createOptions }) => {
    test(title, async ({ page }) => {
      await testMatrixScreenshots(page, { width: 984, screenshots, createOptions });
    });
  });
});
