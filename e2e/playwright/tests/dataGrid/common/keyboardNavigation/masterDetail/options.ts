import type { Properties } from 'devextreme/ui/data_grid';
import { employees, tasks } from './data';

export const gridData = { employees, tasks };

// Runs in the page, where the data arrives as the argument.
export const gridOptions = (data: typeof gridData): Properties => ({
  dataSource: data.employees,
  keyExpr: 'ID',
  showBorders: true,
  columns: [{
    dataField: 'Prefix',
    caption: 'Title',
    width: 70,
  },
  'FirstName',
  'LastName', {
    dataField: 'BirthDate',
    dataType: 'date',
  },
  ],
  editing: {
    mode: 'form',
    allowUpdating: true,
  },
  masterDetail: {
    enabled: true,
    template: (container, options) => {
      const devexpress = (window as any).DevExpress;
      const currentEmployeeData = options.data;

      $('<div>')
        .addClass('master-detail-caption')
        .text(`${currentEmployeeData.FirstName} ${currentEmployeeData.LastName}'s Tasks:`)
        .appendTo(container);

      $('<div>')
        // @ts-expect-error dx.all.d.ts typings are missing
        .dxDataGrid({
          columnAutoWidth: true,
          showBorders: true,
          columns: ['Priority', {
            caption: 'Completed',
            dataType: 'boolean',
            calculateCellValue(rowData: typeof tasks[number]) {
              return rowData.Status === 'Completed';
            },
          }],
          dataSource: new devexpress.data.DataSource({
            store: new devexpress.data.ArrayStore({
              key: 'ID',
              data: data.tasks,
            }),
            filter: ['EmployeeID', '=', options.key],
          }),
        }).appendTo(container);
    },
  },
});
