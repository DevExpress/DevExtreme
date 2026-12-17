import $ from '@js/core/renderer';
import { getPathParts } from '@js/core/utils/data';
import { isDefined, isObject } from '@js/core/utils/type';
import type { InitializedEvent as ButtonInitializedEvent } from '@js/ui/button';
import { ACTIVE_STATE_CLASS } from '@ts/core/widget/widget';
import type { HeaderPanel } from '@ts/grids/grid_core/header_panel/header_panel';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';
import { ViewController } from '@ts/grids/grid_core/modules/modules';
import type { OptionChanged } from '@ts/grids/grid_core/types';
import type { RowsView } from '@ts/grids/grid_core/views/rows_view';
import type { InternalPositionConfig } from '@ts/ui/overlay/overlay';

import type { ColumnChooserView } from './column_chooser_view';
import { CLASSES, COLUMN_CHOOSER_BUTTON_NAME, ICONS } from './const';

const TOOLBAR_ITEM_OPTION_NAMES = ['enabled', 'title'];

export class ColumnChooserViewController extends ViewController {
  private headerPanel?: HeaderPanel;

  private columnChooserView?: ColumnChooserView;

  private rowsView!: RowsView;

  private readonly visibilityChangedHandler = (visible: boolean): void => {
    const buttonClass = this.addWidgetPrefix(CLASSES.columnChooserButton);

    this.headerPanel?.element()?.find(`.${buttonClass}`).toggleClass(ACTIVE_STATE_CLASS, visible);
  };

  private toggleColumnChooser(): void {
    if (this.columnChooserView?.isColumnChooserVisible()) {
      this.columnChooserView.hideColumnChooser();
    } else {
      this.columnChooserView?.showColumnChooser();
    }
  }

  private getColumnChooserToolbarItem(): ToolbarItem | undefined {
    if (!this.option('columnChooser.enabled')) {
      return undefined;
    }

    const onClickHandler = (): void => {
      this.toggleColumnChooser();
    };
    const onInitialized = (e: ButtonInitializedEvent): void => {
      const buttonClass = this.headerPanel?.getToolbarButtonClass(
        this.addWidgetPrefix(CLASSES.columnChooserButton),
      ) ?? '';
      const isPressed = !!this.columnChooserView?.isColumnChooserVisible();

      $(e.element)
        .addClass(buttonClass)
        .toggleClass(ACTIVE_STATE_CLASS, isPressed);
    };
    const hintText = this.option('columnChooser.title');

    return {
      widget: 'dxButton',
      options: {
        icon: ICONS.columnChooser,
        activeStateEnabled: false,
        onClick: onClickHandler,
        hint: hintText,
        text: hintText,
        onInitialized,
        elementAttr: { 'aria-haspopup': 'dialog' },
      },
      showText: 'inMenu',
      location: 'after',
      name: COLUMN_CHOOSER_BUTTON_NAME,
      locateInMenu: 'auto',
      sortIndex: 40,
    };
  }

  public init(): void {
    super.init();
    this.rowsView = this.getView('rowsView');
    this.headerPanel = this.getView('headerPanel');
    this.columnChooserView = this.getView('columnChooserView');

    this.headerPanel?.registerToolbarItem(
      COLUMN_CHOOSER_BUTTON_NAME,
      () => this.getColumnChooserToolbarItem(),
    );

    this.columnChooserView?.visibilityChanged.add(this.visibilityChangedHandler);
  }

  public getPosition(): InternalPositionConfig {
    const position = this.option('columnChooser.position');

    return position ?? {
      my: 'right bottom',
      at: 'right bottom',
      of: this.rowsView?.element(),
      collision: 'fit',
      offset: '-2 -2',
      boundaryOffset: '2 2',
    };
  }

  private isToolbarItemOptionChanged({ fullName, value }: OptionChanged): boolean {
    const [, subOptionName] = getPathParts(fullName);

    if (isDefined(subOptionName)) {
      return TOOLBAR_ITEM_OPTION_NAMES.includes(subOptionName);
    }

    return !isObject(value) || TOOLBAR_ITEM_OPTION_NAMES.some((name) => name in value);
  }

  public optionChanged(args: OptionChanged): void {
    if (args.name === 'columnChooser') {
      if (this.isToolbarItemOptionChanged(args)) {
        this.headerPanel?.refreshToolbarByItem(COLUMN_CHOOSER_BUTTON_NAME);
        args.handled = true;
      }
    } else {
      super.optionChanged(args);
    }
  }
}
