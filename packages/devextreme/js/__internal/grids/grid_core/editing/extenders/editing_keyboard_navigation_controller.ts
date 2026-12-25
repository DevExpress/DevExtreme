import { addNamespace, normalizeKeyName } from '@js/common/core/events/utils';
import $ from '@js/core/renderer';
import type { DxEvent } from '@js/events';
import eventsEngine from '@ts/events/core/events_engine';
import type { KeyboardKeyDownEvent } from '@ts/events/core/keyboard_processor';
import type { KeyboardNavigationController } from '@ts/grids/grid_core/keyboard_navigation/keyboard_navigation';
import type { ModuleType } from '@ts/grids/grid_core/types';
import gridCoreUtils from '@ts/grids/grid_core/utils';

import { CLASSES } from '../const';
import type { EditingKeyboardNavigationControllerExtension } from '../types';

const COMMAND_BUTTON_NAMESPACE = 'dxDataGridCommandButton';
const COMMAND_BUTTON_SELECTOR = `.${CLASSES.commandEdit} a.${CLASSES.link}`;
const DISABLED_STATE_CLASS = 'dx-state-disabled';

interface PressedCommandButton {
  target: EventTarget | null;
  isCanceled: boolean;
}

export const editingKeyboardNavigationControllerExtender = (
  Base: ModuleType<KeyboardNavigationController>,
): ModuleType<
  KeyboardNavigationController & EditingKeyboardNavigationControllerExtension
> => class EditingKeyboardNavigationControllerExtender extends Base {
  private pressedCommandButton?: PressedCommandButton;

  private readonly subscribeToCommandButtonEvents = (): void => {
    const $rowsView = this._rowsView.element();
    const eventNames = addNamespace('keydown keyup focusout', COMMAND_BUTTON_NAMESPACE);

    eventsEngine.off(
      $rowsView,
      eventNames,
      COMMAND_BUTTON_SELECTOR,
      this.commandButtonEventHandler,
    );
    eventsEngine.on($rowsView, eventNames, COMMAND_BUTTON_SELECTOR, this.commandButtonEventHandler);
  };

  private readonly commandButtonEventHandler = (event: DxEvent<KeyboardEvent>): void => {
    if (!this.isEventInCurrentGrid(event)) {
      return;
    }

    if (event.type === 'focusout') {
      this.pressedCommandButton = undefined;
    } else if (normalizeKeyName(event) === 'space') {
      if (event.type === 'keyup') {
        this.commandButtonSpaceKeyUp(event);
      } else if (!this.isKeyboardEnabled()) {
        this.commandButtonSpaceKeyDown(event);
      }
    }
  };

  private isEventInCurrentGrid(event: DxEvent): boolean {
    return gridCoreUtils.isElementInCurrentGrid(this, $(event.target));
  }

  private isCommandButtonEvent(event: DxEvent): boolean {
    return $(event.target).is(COMMAND_BUTTON_SELECTOR) && this.isEventInCurrentGrid(event);
  }

  private prepareCommandCellFocus(target: EventTarget | null): void {
    const $cell = this.getCellElementFromTarget(target);

    if (!this.isKeyboardEnabled() || !$cell.hasClass(CLASSES.commandEdit)) {
      return;
    }

    this.setupFocusedView();
    this._updateFocusedCellPosition($cell);
    this.refocusAfterRender();
  }

  private commandButtonSpaceKeyDown(event: DxEvent<KeyboardEvent>): void {
    const isPrevented = event.isDefaultPrevented();
    const isDisabled = $(event.target).hasClass(DISABLED_STATE_CLASS);

    event.preventDefault();

    if (this.pressedCommandButton?.target !== event.target) {
      this.pressedCommandButton = { target: event.target, isCanceled: false };
    }

    if (isPrevented || isDisabled) {
      this.pressedCommandButton.isCanceled = true;
    }
  }

  private commandButtonSpaceKeyUp(event: DxEvent<KeyboardEvent>): void {
    const pressed = this.pressedCommandButton;

    event.preventDefault();
    this.pressedCommandButton = undefined;

    if (pressed?.target === event.target && !pressed.isCanceled) {
      this.prepareCommandCellFocus(event.target);
      eventsEngine.trigger($(event.target), 'click');
    }
  }

  protected processOnKeyDown(eventArgs: KeyboardKeyDownEvent): boolean {
    const isHandled = super.processOnKeyDown(eventArgs);

    if (eventArgs.keyName === 'space' && this.isCommandButtonEvent(eventArgs.originalEvent)) {
      this.commandButtonSpaceKeyDown(eventArgs.originalEvent);
    }

    return isHandled;
  }

  public restoreElementFocus(element: HTMLElement): void {
    // Without a focused cell, focusinHandler redirects focus from the button to the first cell
    this.prepareCommandCellFocus(element);
    eventsEngine.trigger($(element), 'focus');
  }

  public init(): void {
    super.init();

    this._rowsView?.renderCompleted.remove(this.subscribeToCommandButtonEvents);
    this._rowsView?.renderCompleted.add(this.subscribeToCommandButtonEvents);
  }

  public dispose(): void {
    super.dispose();
    this._rowsView?.renderCompleted.remove(this.subscribeToCommandButtonEvents);
  }
};
