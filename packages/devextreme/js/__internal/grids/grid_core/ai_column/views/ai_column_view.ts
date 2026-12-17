import messageLocalization from '@js/common/core/localization/message';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import type { Item, ItemClickEvent, Properties as DropDownProperties } from '@js/ui/drop_down_button';
import DropDownButton from '@js/ui/drop_down_button';
import type { Column, ColumnOptionChange, ColumnsChanges } from '@ts/grids/grid_core/columns_controller/types';

import type { ColumnHeadersView } from '../../column_headers/column_headers';
import type { ColumnsResizerViewController } from '../../columns_resizing_reordering/columns_resizing_reordering';
import type { ModuleType } from '../../types';
import type { ColumnViewTemplate } from '../../views/types';
import { AI_COLUMN_NAME, CLASSES, ICON_NAMES } from '../const';
import type { AIColumnController } from '../controllers/ai_column_controller';
import type { AIPromptEditorViewController } from '../controllers/ai_prompt_editor_view_controller';
import { createAIHeaderContainer, createChatSparkleOutlineIcon } from '../dom';
import {
  getAIColumnOptionChanges,
  isAIColumnHeader,
  isAIOptionChangeWithoutRepaint,
  isHeaderDropDownButtonVisible,
  isPromptOption,
} from '../utils';

export const columnHeadersViewExtender = (
  Base: ModuleType<ColumnHeadersView>,
): ModuleType<ColumnHeadersView> => class AIColumnHeadersViewExtender extends Base {
  private aiColumnController!: AIColumnController;

  private aiPromptEditorController!: AIPromptEditorViewController;

  private columnsResizer!: ColumnsResizerViewController;

  private activeDropDownButtonInstance!: DropDownButton | null;

  private getDropDownButtonItems(column: Column): Item[] {
    return [
      {
        key: 'autoFill',
        icon: ICON_NAMES.autoFill,
        text: messageLocalization.format('dxDataGrid-aiDropDownAutofill'),
      },
      {
        key: 'regenerate',
        icon: ICON_NAMES.regenerate,
        text: messageLocalization.format('dxDataGrid-aiPromptEditorRegenerateButton'),
        disabled: !column.ai?.prompt,
      },
      {
        key: 'clear',
        icon: ICON_NAMES.clear,
        text: messageLocalization.format('dxDataGrid-aiDropDownClear'),
        disabled: !column.ai?.prompt,
      },
    ];
  }

  private getDropDownButtonInstance($container: dxElementWrapper): DropDownButton {
    return DropDownButton.getInstance($container.find(`.${CLASSES.aiColumnHeaderButton}`)[0]) as DropDownButton;
  }

  private getDropDownButtonConfig(
    column: Column,
    $container: dxElementWrapper,
  ): DropDownProperties {
    const alignment = column.alignment === 'right' ? 'left' : 'right';

    return {
      showArrowIcon: false,
      icon: 'overflow',
      stylingMode: 'text',
      useItemTextAsTitle: false,
      items: this.getDropDownButtonItems(column),
      onItemClick: (e: ItemClickEvent): void => {
        const { key: actionName } = e.itemData;

        // eslint-disable-next-line default-case
        switch (actionName) {
          case 'autoFill':
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            this.aiPromptEditorController.show($container[0], column);
            break;
          case 'regenerate':
            this.aiColumnController.sendRequest(column.name as string, false);
            break;
          case 'clear':
            this.aiColumnController.clearAIColumn(column.name as string);
            break;
        }
      },
      dropDownOptions: {
        width: 180,
        position: {
          of: $container[0],
          at: `${alignment} bottom`,
          my: `${alignment} top`,
        },
        onShown: (): void => {
          this.activeDropDownButtonInstance = this.getDropDownButtonInstance($container);
        },
        onHidden: (): void => {
          this.activeDropDownButtonInstance = null;
        },
        onDisposing: (): void => {
          this.activeDropDownButtonInstance = null;
        },
      },
    };
  }

  private renderHeaderDropDownButton(column: Column, $container: dxElementWrapper): void {
    const $dropDownButton = $('<div>')
      .addClass(CLASSES.aiColumnHeaderButton)
      .appendTo($container);

    this._createComponent(
      $dropDownButton,
      DropDownButton,
      this.getDropDownButtonConfig(column, $container),
    );
  }

  private renderAIHeader($container: dxElementWrapper, column: Column): void {
    const $iconElement = createChatSparkleOutlineIcon();
    const $aiHeaderContainer = createAIHeaderContainer();
    const $cellContent = this.createCellContent($container, column);

    $cellContent.text(column.caption ?? '');
    $aiHeaderContainer
      .append($iconElement)
      .append($cellContent)
      .appendTo($container);
  }

  protected getHeaderDefaultTemplate($container: dxElementWrapper, options): void {
    if (isAIColumnHeader(options.column)) {
      this.renderAIHeader($container, options.column);
      return;
    }

    super.getHeaderDefaultTemplate($container, options);
  }

  protected _processTemplate(template, options): ColumnViewTemplate {
    const renderingTemplate = super._processTemplate(template, options);
    const { column } = options;
    const needToRenderHeaderDropDownButton = isAIColumnHeader(options.column, options.rowType)
      && isHeaderDropDownButtonVisible(options.column);

    if (renderingTemplate && needToRenderHeaderDropDownButton) {
      return {
        render: (args): void => {
          renderingTemplate.render(args);
          this.renderHeaderDropDownButton(column, $(args.container));
        },
      };
    }

    return renderingTemplate;
  }

  protected _columnOptionChanged(e: ColumnsChanges): void {
    if (!isAIOptionChangeWithoutRepaint(e)) {
      super._columnOptionChanged(e);
    }

    getAIColumnOptionChanges(e).forEach((change) => {
      this.aiColumnOptionChanged(change);
    });
  }

  private aiColumnOptionChanged({ column, optionName, value }: ColumnOptionChange): void {
    const columns: Column[] = this._columnsController.getColumns();
    const isPromptOptionName = isPromptOption(optionName, value);
    const isExistingColumn = columns.includes(column);

    if (isPromptOptionName && isExistingColumn) {
      const visibleIndex = this._columnsController.getVisibleIndex(column.index);
      const $headerElement = this.getHeaderElement(visibleIndex);
      const dropDownButtonInstance = this.getDropDownButtonInstance($headerElement);

      dropDownButtonInstance?.option('items', this.getDropDownButtonItems(column));
    }
  }

  public init(): void {
    super.init();
    this.aiColumnController = this.getController('aiColumn');
    this.aiPromptEditorController = this.getController('aiPromptEditor');
    this.columnsResizer = this.getController('columnsResizer');

    this.columnsResizer.resizeStarted.add(() => {
      /**
       * We need to manually close the DropDownMenu button and AIPromptEditor
       * because the stopPropagation method is called
       * when the cell resize is initiated.
       * Calling this method is necessary to fix bug T252661.
       */
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      this.activeDropDownButtonInstance?.close();
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      this.aiPromptEditorController.hide();
    });
  }

  public renderDragCellContent($dragContainer: dxElementWrapper, column: Column): void {
    if (column.type === AI_COLUMN_NAME) {
      this.renderAIHeader($dragContainer, column);
      return;
    }

    super.renderDragCellContent($dragContainer, column);
  }
};
