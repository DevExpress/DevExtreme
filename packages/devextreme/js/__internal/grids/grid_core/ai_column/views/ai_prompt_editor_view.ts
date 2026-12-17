import $ from '@js/core/renderer';
import domAdapter from '@ts/core/dom_adapter';
import type { Column, ColumnOptionChange, ColumnsChanges } from '@ts/grids/grid_core/columns_controller/types';

import { AIPromptEditor } from '../../ai_prompt_editor/ai_prompt_editor';
import type { AIPromptEditorOptions } from '../../ai_prompt_editor/types';
import type { ColumnsController } from '../../columns_controller/columns_controller';
import { getColumnHeaderCellSelector } from '../../columns_controller/columns_controller_utils';
import { View } from '../../modules/modules';
import { AI_COLUMN_NAME } from '../const';
import type { AIColumnController } from '../controllers/ai_column_controller';
import {
  getAIColumnOptionChanges,
  isAIColumnAutoMode,
  isEditorOptions,
  isPopupOptions,
  isPromptOption,
  isRefreshOption,
} from '../utils';

export class AIPromptEditorView extends View {
  private columnsController!: ColumnsController;

  private aiColumnController!: AIColumnController;

  private promptEditorInstance!: AIPromptEditor;

  private columnsChangedHandler!: (e: ColumnsChanges) => void;

  private getAIPromptEditorConfig(
    column: Column,
  ): AIPromptEditorOptions {
    const alignment = column.alignment === 'right' ? 'left' : 'right';
    const visibleIndex = this.columnsController.getVisibleIndex(column.index);

    return {
      prompt: column.ai?.prompt ?? '',
      // @ts-expect-error the view is rendered here
      container: this.element(),
      createComponent: this._createComponent.bind(this),
      onSubmit: (): void => {
        this.promptEditorInstance.updateStateOnAction('apply');
        this.columnsController.columnOption(
          column.index,
          'ai.prompt',
          this.promptEditorInstance.getEditorValue(),
        );
      },
      onStop: (): void => {
        this.promptEditorInstance.updateStateOnAction('stop');
        this.aiColumnController.abortAIColumnRequest(column.name as string);
      },
      onRefresh: (): void => {
        this.promptEditorInstance.updateStateOnAction('regenerate');
        this.aiColumnController.sendRequest(column.name as string, false, false);
      },
      popupOptions: {
        container: domAdapter.getBody(),
        onHiding: (): void => {
          this.promptEditorInstance.updateStateOnAction('stop');
          this.aiColumnController.abortAIColumnRequest(column.name as string);
        },
        position: {
          my: `${alignment} top`,
          at: `${alignment} bottom`,
          of: getColumnHeaderCellSelector(visibleIndex),
          collision: 'fit',
          boundary: this.component.element(),
        },
        ...column.ai?.popup,
      },
      editorOptions: {
        ...column.ai?.editorOptions,
      },
    };
  }

  private updatePromptEditorInstance(column: Column): void {
    const config = this.getAIPromptEditorConfig(column);

    if (!this.promptEditorInstance) {
      this.promptEditorInstance = new AIPromptEditor(config);
    } else {
      this.promptEditorInstance.updateOptions(config);
    }
  }

  private ensureAIPromptEditorVisibility(): void {
    const aiColumns = this.aiColumnController.getAIColumns();
    const aiColumnsWithVisiblePopup = aiColumns.filter((column) => column.ai?.popup?.visible);
    if (aiColumnsWithVisiblePopup.length > 0) {
      this.updatePromptEditorInstance(aiColumnsWithVisiblePopup[0]);
    }
  }

  public init(): void {
    this.columnsController = this.getController('columns');
    this.aiColumnController = this.getController('aiColumn');

    this.aiColumnController.aiRequestCompleted.add(() => {
      this.promptEditorInstance?.updatePrompt(this.promptEditorInstance.getEditorValue());
      this.promptEditorInstance?.updateStateOnAction('stop');
    });
    this.aiColumnController.aiRequestRejected.add(() => {
      this.promptEditorInstance?.updateStateOnAction('stop');
    });
    this.renderCompleted.add(() => {
      this.ensureAIPromptEditorVisibility();
    });

    this.columnsChangedHandler = this.handleColumnsChanged.bind(this);
    this.columnsController.columnsChanged.add(this.columnsChangedHandler);
  }

  public show(cellElement: HTMLElement, column: Column): Promise<boolean> {
    const $cellElement = $(cellElement);

    if (!$cellElement?.length || column?.type !== AI_COLUMN_NAME) {
      return Promise.resolve(false);
    }

    this.updatePromptEditorInstance(column);
    return this.promptEditorInstance.show();
  }

  public hide(): Promise<boolean> {
    return this.promptEditorInstance?.hide();
  }

  public isApplying(): boolean {
    return !!this.promptEditorInstance?.isApplying();
  }

  public getPromptEditorInstance(): AIPromptEditor {
    return this.promptEditorInstance;
  }

  private handleColumnsChanged(e: ColumnsChanges): void {
    getAIColumnOptionChanges(e).forEach((change) => {
      this.aiColumnOptionChanged(change);
    });
  }

  // TODO: support changing all columns and the entire column
  private aiColumnOptionChanged({ column, optionName, value }: ColumnOptionChange): void {
    const isPromptOptionName = isPromptOption(optionName, value);

    if (isPromptOptionName) {
      this.promptEditorInstance?.updatePrompt(value as string);
    }

    if (isPromptOptionName
        && (isAIColumnAutoMode(column) || this.isApplying())) {
      this.aiColumnController.sendRequest(
        column.name as string,
        false,
        !this.promptEditorInstance?.isVisible(),
      );
    }

    const needUpdatePopup = isPopupOptions(optionName, value);
    const needUpdateEditor = isEditorOptions(optionName, value);
    if (needUpdatePopup || needUpdateEditor) {
      this.updatePromptEditorInstance(column);
    }

    if (isRefreshOption(optionName, value)) {
      // TODO: this.component.refresh();
    }
  }
}
