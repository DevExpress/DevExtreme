import {
  AIColumnController,
  AIPromptEditorView,
  AIPromptEditorViewController,
  columnHeadersViewExtender,
  dataControllerExtender,
} from '@ts/grids/grid_core/ai_column/index';

import gridCore from '../core';

gridCore.registerModule('aiColumn', {
  controllers: {
    aiColumn: AIColumnController,
    aiPromptEditor: AIPromptEditorViewController,
  },
  views: {
    aiPromptEditorView: AIPromptEditorView,
  },
  extenders: {
    controllers: {
      data: dataControllerExtender,
    },
    views: {
      columnHeadersView: columnHeadersViewExtender,
    },
  },
});
