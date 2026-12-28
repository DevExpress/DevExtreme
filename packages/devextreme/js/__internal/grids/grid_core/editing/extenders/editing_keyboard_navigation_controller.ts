import $ from '@js/core/renderer';
import eventsEngine from '@ts/events/core/events_engine';
import type { KeyboardNavigationController } from '@ts/grids/grid_core/keyboard_navigation/keyboard_navigation';
import type { ModuleType } from '@ts/grids/grid_core/types';

import { CLASSES } from '../const';
import type { EditingKeyboardNavigationControllerExtension } from '../types';

export const editingKeyboardNavigationControllerExtender = (
  Base: ModuleType<KeyboardNavigationController>,
): ModuleType<
  KeyboardNavigationController & EditingKeyboardNavigationControllerExtension
> => class EditingKeyboardNavigationControllerExtender extends Base {
  private prepareCommandCellFocus(target: EventTarget | null): void {
    const $cell = this.getCellElementFromTarget(target);

    if (!this.isKeyboardEnabled() || !$cell.hasClass(CLASSES.commandEdit)) {
      return;
    }

    this.setupFocusedView();
    this._updateFocusedCellPosition($cell);
    this.refocusAfterRender();
  }

  public restoreElementFocus(element: HTMLElement): void {
    // Without a focused cell, focusinHandler redirects focus from the button to the first cell
    this.prepareCommandCellFocus(element);
    eventsEngine.trigger($(element), 'focus');
  }
};
