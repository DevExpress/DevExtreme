/* eslint-disable spellcheck/spell-checker */
import type { DataType } from '@js/common';
import $ from '@js/core/renderer';
import type * as dxForm from '@js/ui/form';
import type { ReadonlySignal } from '@ts/core/state_manager/index';
import { computed } from '@ts/core/state_manager/index';
import { extend } from '@ts/core/utils/extend';
import { findInstanceByElement } from '@ts/core/utils/public_component';
import { forEachFormItems } from '@ts/grids/grid_core/editing/editing_utils';
import Validator from '@ts/ui/validator';
import { createRef } from 'inferno';

import { ColumnsController } from '../../columns_controller/columns_controller';
import { View } from '../../core/view';
import { ItemsController } from '../../items_controller/items_controller';
import { KeyboardNavigationController } from '../../keyboard_navigation/index';
import { OptionsController } from '../../options_controller/options_controller';
import { ToolbarController } from '../../toolbar/controller';
import type { DefaultToolbarItem } from '../../toolbar/types';
import { EditingController } from '../controller';
import type { ColumnFormItem } from '../types';
import { PendingPromises } from '../utils';
import type { Props } from './component';
import { EditPopup } from './component';

const EDITOR_TYPES_BY_DATA_TYPE: Record<DataType, dxForm.FormItemComponent> = {
  string: 'dxTextBox',
  number: 'dxNumberBox',
  boolean: 'dxCheckBox',
  object: 'dxTextBox',
  date: 'dxDateBox',
  datetime: 'dxDateBox',
};

export class EditPopupView extends View<Props> {
  private readonly promises = new PendingPromises();

  private readonly formRef = createRef<dxForm.default>();

  protected component = EditPopup;

  private readonly items = computed((): dxForm.Item[] => {
    const userItems = this.options.oneWay('editing.form.items').value;

    if (userItems) {
      return userItems;
    }

    return this.columnsController.columns.value.map((column) => ({
      column,
      name: column.name,
      dataField: column.dataField,
    }));
  });

  private readonly customEditorItems = computed((): string[] => {
    const items = this.items.value;
    const result: string[] = [];

    forEachFormItems(items, (item) => {
      const itemId = item?.name || item?.dataField;

      if (itemId && !!item.editorType) {
        result.push(itemId);
      }
    });

    return result;
  });

  private readonly visible = computed(() => !!this.editingController.editingCard.value);

  public static dependencies = [
    OptionsController, ColumnsController,
    ItemsController, EditingController,
    ToolbarController, KeyboardNavigationController,
  ] as const;

  constructor(
    private readonly options: OptionsController,
    private readonly columnsController: ColumnsController,
    private readonly itemsController: ItemsController,
    private readonly editingController: EditingController,
    private readonly toolbar: ToolbarController,
    private readonly kbn: KeyboardNavigationController,
  ) {
    super();

    this.toolbar.addDefaultItem(
      computed((): DefaultToolbarItem => {
        const { addCard } = this.editingController.texts.value;

        return {
          name: 'addCardButton',
          location: 'after',
          widget: 'dxButton',
          showText: 'inMenu',
          locateInMenu: 'auto',
          options: {
            icon: 'add',
            text: addCard,
            hint: addCard,
            onClick: () => this.editingController.addCard(),
          },
        };
      }),
      this.editingController.allowAdding,
    );

    this.editingController.provideValidateMethod(async (): Promise<boolean> => {
      const form = this.formRef.current;

      if (!form) {
        return true;
      }

      const preValidationResult = form.validate();
      const validationResult = await (preValidationResult.complete ?? preValidationResult);

      return !!validationResult.isValid;
    });
  }

  protected getProps(): ReadonlySignal<Props> {
    return computed(() => ({
      visible: this.visible.value,
      formProps: this.options.oneWay('editing.form').value,
      popupProps: this.options.oneWay('editing.popup').value,
      formRef: this.formRef,
      onSave: (): void => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        this.editingController.save();
        this.kbn.returnFocus();
      },
      onCancel: (): void => {
        this.editingController.cancel();
        this.kbn.returnFocus();
      },
      onHide: (): void => {
        this.editingController.cancel();
        this.kbn.returnFocus();
      },
      items: this.items.value,
      customizeItem: this.customizeItems,
      texts: this.editingController.texts.value,
    }));
  }

  private readonly customizeItems = (item: dxForm.Item): void => {
    this.customizeItemCore(item);
    this.options.oneWay('editing.form.customizeItem').peek()?.(item);
  };

  private customizeItemCore(item: dxForm.Item): void {
    const editingCard = this.editingController.editingCard.peek();
    const columns = this.columnsController.columns.peek();
    const customEditorItems = this.customEditorItems.peek();

    if (!editingCard) {
      return;
    }

    if (item.itemType !== 'simple') {
      return;
    }

    const simpleFormItem = item as ColumnFormItem;
    const itemId = simpleFormItem.name ?? simpleFormItem.dataField;

    const column = simpleFormItem.column
        ?? columns.find((c) => c.name === itemId)
        ?? columns.find((c) => c.dataField === itemId);

    if (!column) {
      return;
    }

    simpleFormItem.column = column;

    if (itemId && !customEditorItems.includes(itemId)) {
      simpleFormItem.editorType = EDITOR_TYPES_BY_DATA_TYPE[column.dataType];
    }

    extend(simpleFormItem, column.formItem);

    simpleFormItem.dataField ??= column.dataField;
    simpleFormItem.validationRules ??= column.validationRules;
    simpleFormItem.label = {
      text: column.caption,
      ...column.formItem.label,
    };

    const originalContentReady = simpleFormItem?.editorOptions?.onContentReady;

    simpleFormItem.editorOptions = {
      stylingMode: 'outlined',
      disabled: !column.allowEditing,
      ...column.editorOptions,
      ...column.formItem.editorOptions,
      ...simpleFormItem.editorOptions,
      onValueChanged: async ({ value }): Promise<void> => {
        const newData = {};
        await this.promises.add(
          Promise.resolve(column.setFieldValue.bind(column)(newData, value, editingCard.data)),
        );
        this.editingController.addChange(editingCard.key, newData);
      },
      value: editingCard?.fields.find(
        (c) => c.column.name === column.name,
      )?.value ?? null,
      onContentReady: (e): void => {
        // TODO: refactor
        setTimeout(() => {
          findInstanceByElement($(e.element), Validator)?.option('dataGetter', () => ({
            data: this.editingController.editingCard.peek()?.data,
            column,
          }));
        });
        originalContentReady?.(e);
      },
    };

    if (simpleFormItem.editorType === 'dxDateBox') {
      simpleFormItem.editorOptions.type = column.dataType;
    }
  }
}
