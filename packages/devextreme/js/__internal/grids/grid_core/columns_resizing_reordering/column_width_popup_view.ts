import messageLocalization from '@js/common/core/localization/message';
import type { dxElementWrapper } from '@js/core/renderer';
import { getDefaultAlignment } from '@js/core/utils/position';
import type { PopupProperties } from '@ts/ui/popup/popup';
import Popup from '@ts/ui/popup/popup';

import modules from '../modules/modules';
import { CLASSES } from './const';

export class ColumnWidthPopupView extends modules.View {
  private popupInstance?: Popup;

  private getPopupConfig(): PopupProperties {
    const title = messageLocalization.format('dxDataGrid-columnWidthPopupTitle');

    return {
      width: 'auto',
      height: 'auto',
      visible: false,
      shading: false,
      showTitle: true,
      title,
      showCloseButton: false,
      dragEnabled: false,
      hideOnOutsideClick: true,
      hideOnParentScroll: false,
      tabFocusLoopEnabled: true,
      wrapperAttr: { class: this.addWidgetPrefix(CLASSES.columnWidthPopup) },
    };
  }

  private createPopupInstance(): Popup | undefined {
    const $element = this.element();

    return $element && this._createComponent($element, Popup, this.getPopupConfig());
  }

  public show($headerCell: dxElementWrapper): void {
    this.popupInstance ??= this.createPopupInstance();

    if (!this.popupInstance) {
      return;
    }

    const alignment = getDefaultAlignment(this.option('rtlEnabled'));

    this.popupInstance.option('position', {
      my: `${alignment} top`,
      at: `${alignment} bottom`,
      of: $headerCell,
      collision: 'fit fit',
    });

    // eslint-disable-next-line @typescript-eslint/no-floating-promises -- fire-and-forget
    this.popupInstance.show();
  }
}
