import messageLocalization from '@js/common/core/localization/message';
import dataGridCore from '@ts/grids/data_grid/core';

import { ExportController } from './export_view_controller';
import { exportEditingViewControllerExtender } from './extenders/export_editing_view_controller';

dataGridCore.registerModule('export', {
  defaultOptions() {
    return {
      export: {
        enabled: false,
        fileName: 'DataGrid',
        formats: ['xlsx'],
        allowExportSelectedData: false,
        texts: {
          exportTo: messageLocalization.format('dxDataGrid-exportTo'),
          exportAll: messageLocalization.format('dxDataGrid-exportAll'),
          exportSelectedRows: messageLocalization.format('dxDataGrid-exportSelectedRows'),
        },
      },
    };
  },
  controllers: {
    export: ExportController,
  },
  extenders: {
    controllers: {
      editing: exportEditingViewControllerExtender,
    },
  },
});
