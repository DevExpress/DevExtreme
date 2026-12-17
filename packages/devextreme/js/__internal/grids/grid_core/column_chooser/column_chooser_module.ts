import type { ColumnChooser } from '@js/common/grids';

import { ColumnChooserView } from './column_chooser_view';
import { ColumnChooserViewController } from './column_chooser_view_controller';
import { defaultOptions } from './const';
import { columnChooserColumnHeadersViewExtender } from './extenders/column_chooser_column_headers_view';
import { columnChooserColumnsControllerExtender } from './extenders/column_chooser_columns_controller';

export const columnChooserModule = {
  defaultOptions(): { columnChooser: ColumnChooser } {
    return defaultOptions;
  },
  controllers: {
    columnChooser: ColumnChooserViewController,
  },
  views: {
    columnChooserView: ColumnChooserView,
  },
  extenders: {
    views: {
      columnHeadersView: columnChooserColumnHeadersViewExtender,
    },
    controllers: {
      columns: columnChooserColumnsControllerExtender,
    },
  },
};
