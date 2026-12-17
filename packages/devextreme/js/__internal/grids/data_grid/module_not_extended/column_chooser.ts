import { columnChooserModule } from '@ts/grids/grid_core/column_chooser/column_chooser_module';

import gridCore from '../core';

export const ColumnChooserViewController = columnChooserModule.controllers.columnChooser;
export const ColumnChooserView = columnChooserModule.views.columnChooserView;

gridCore.registerModule('columnChooser', columnChooserModule);
