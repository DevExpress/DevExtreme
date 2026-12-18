import type { PositionConfig } from '@js/common/core/animation';
import animationPosition from '@js/common/core/animation/position';
import { locate, move } from '@js/common/core/animation/translator';
import { name as clickEventName } from '@js/common/core/events/click';
import { addNamespace, isCommandKeyPressed, normalizeKeyName } from '@js/common/core/events/utils/index';
import messageLocalization from '@js/common/core/localization/message';
import registerComponent from '@js/core/component_registrator';
import devices from '@js/core/devices';
import { getPublicElement } from '@js/core/element';
import Guid from '@js/core/guid';
import type { DefaultOptionsRule } from '@js/core/options/utils';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import browser from '@js/core/utils/browser';
import {
  // @ts-expect-error fix on core/utils level
  splitPair,
} from '@js/core/utils/common';
import type { DeferredObj } from '@js/core/utils/deferred';
import { extend } from '@js/core/utils/extend';
import { getDefaultAlignment } from '@js/core/utils/position';
import { isDefined } from '@js/core/utils/type';
import { getWindow, hasWindow } from '@js/core/utils/window';
import type {
  DxEvent,
  EventInfo,
  PointerInteractionEvent,
} from '@js/events';
import type dxDropDownEditor from '@js/ui/drop_down_editor/ui.drop_down_editor';
import type { dxDropDownEditorOptions, Properties } from '@js/ui/drop_down_editor/ui.drop_down_editor';
import type dxPopup from '@js/ui/popup';
import type { InitializedEvent as PopupInitializedEvent, ToolbarItem } from '@js/ui/popup';
import Popup from '@js/ui/popup/ui.popup';
import errors from '@js/ui/widget/ui.errors';
import { FunctionTemplate } from '@ts/core/templates/function_template';
import { getComponentInstance } from '@ts/core/utils/public_component';
import { focused } from '@ts/core/utils/selectors';
import type { OptionChanged } from '@ts/core/widget/types';
import Widget from '@ts/core/widget/widget';
import eventsEngine from '@ts/events/core/events_engine';
import type { PositioningEvent } from '@ts/ui/overlay/overlay';
import type { PopoverProperties as InternalPopoverProperties } from '@ts/ui/popover/popover';
import type { PopupProperties as InternalPopupProperties } from '@ts/ui/popup/popup';
import TextBox from '@ts/ui/text_box/text_box';
import type { TextEditorInternalProperties } from '@ts/ui/text_box/text_editor.base';

import type Popover from '../popover/popover';
import type { TextEditorButtonInfo } from '../text_box/texteditor_button_collection/index';
import DropDownButton from './drop_down_button';
import { getElementWidth } from './utils';

export const DROP_DOWN_EDITOR_CLASS = 'dx-dropdowneditor';
const DROP_DOWN_EDITOR_INPUT_WRAPPER = 'dx-dropdowneditor-input-wrapper';
const DROP_DOWN_EDITOR_BUTTON_ICON = 'dx-dropdowneditor-icon';
const DROP_DOWN_EDITOR_OVERLAY = 'dx-dropdowneditor-overlay';
const DROP_DOWN_EDITOR_OVERLAY_FLIPPED = 'dx-dropdowneditor-overlay-flipped';
const DROP_DOWN_EDITOR_ACTIVE = 'dx-dropdowneditor-active';
const DROP_DOWN_EDITOR_FIELD_CLICKABLE = 'dx-dropdowneditor-field-clickable';
const DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER = 'dx-dropdowneditor-field-template-wrapper';
export const DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON = 'dx-dropdowneditor-field-before-template-wrapper';
export const DROP_DOWN_EDITOR_AFTER_FIELD_ADDON = 'dx-dropdowneditor-field-after-template-wrapper';
const DROP_DOWN_EDITOR_VALUE_TEMPLATE_WRAPPER = 'dx-dropdowneditor-value-template-wrapper';
const DROP_DOWN_EDITOR_WITH_VALUE_TEMPLATE = 'dx-dropdowneditor-with-value-template';

const OVERLAY_CONTENT_LABEL = 'Dropdown';

const isIOs = devices.current().platform === 'ios';

export const DROP_DOWN_EDITOR_DEPRECATED_OPTIONS = {
  fieldTemplate: {
    since: '25.2',
    message: 'Use the \'fieldAddons\' option instead',
  },
};

export interface DropDownEditorInternalProperties extends TextEditorInternalProperties {
  buttonsLocation?: string;

  dropDownOptions?: InternalPopupProperties | InternalPopoverProperties;

  fieldTemplate?: string | Element | Function | null;

  valueTemplate?: string | Element | Function | null;

  popupPosition?: PositionConfig;

  useHiddenSubmitElement?: boolean;

  applyButtonText?: string;

  cancelButtonText?: string;

  _cached_dropDownOptions?: InternalPopupProperties | InternalPopoverProperties;
}

export interface DropDownEditorProperties<
  TComponent = dxDropDownEditor,
> extends Omit<dxDropDownEditorOptions<TComponent>, 'dropDownOptions'>, DropDownEditorInternalProperties {
  onPopupInitialized?: (e: { component: TComponent; popup: dxPopup }) => void;
}

interface TemplateRenderPayload {
  model: Properties['value'];
  container: Element;
  onRendered?: () => void;
}

export interface FieldTemplate {
  render: (payload: TemplateRenderPayload) => void
}

interface FieldAddonsTemplates {
  beforeTemplate: FieldTemplate | null;
  afterTemplate: FieldTemplate | null;
}

type PopupToolbarItemConfig = ToolbarItem & { shortcut?: string };

function createTemplateWrapperElement(): dxElementWrapper {
  return $('<div>').addClass(DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER);
}

class DropDownEditor<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TProperties extends DropDownEditorProperties<any> = DropDownEditorProperties,
> extends TextBox<TProperties> {
  _$container!: dxElementWrapper;

  _$submitElement?: dxElementWrapper;

  _$popup?: dxElementWrapper;

  _popup?: Popup | Popover;

  _$templateWrapper?: dxElementWrapper;

  _$beforeFieldAddon?: dxElementWrapper | null;

  _$afterFieldAddon?: dxElementWrapper | null;

  _$valueTemplateWrapper?: dxElementWrapper | null;

  _openAction!: (event?: Record<string, unknown>) => void;

  _closeAction!: (event?: Record<string, unknown>) => void;

  _openOnFieldClickAction?: (event?: Record<string, unknown>) => void;

  _activeRenderContext?: symbol;

  _popupInitializedAction!: (event?: EventInfo<DropDownEditor> & {
    popup?: Popup;
  }) => void;

  _popupContentId?: string;

  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
  _supportedKeys(): Record<string, (e: KeyboardEvent) => boolean | void> {
    return {
      ...super._supportedKeys(),
      tab: (e): void => {
        const { opened } = this.option();
        if (!opened) {
          return;
        }
        if (!this._popup?.getFocusableElements().length) {
          this.close();
          return;
        }

        const $focusableElement = e.shiftKey
          ? this._getLastPopupElement()
          : this._getFirstPopupElement();

        if ($focusableElement) {
          const $target = getComponentInstance<Widget>($focusableElement)?._focusTarget?.();
          const $focusTarget = $target?.length ? $target : $focusableElement;
          eventsEngine.trigger($focusTarget, 'focus');
          // @ts-expect-error ts-error should be added on dxElementWrapper level
          $focusTarget.select();
        }
        e.preventDefault();
      },
      escape: (e): boolean => {
        const { opened } = this.option();
        if (opened) {
          e.preventDefault();
        }

        this.close();

        return true;
      },
      upArrow: (e): boolean => {
        if (!isCommandKeyPressed(e)) {
          e.preventDefault();
          e.stopPropagation();
          if (e.altKey) {
            this.close();
            return false;
          }
        }
        return true;
      },
      downArrow: (e): boolean => {
        if (!isCommandKeyPressed(e)) {
          e.preventDefault();
          e.stopPropagation();
          if (e.altKey) {
            this._validatedOpening();
            return false;
          }
        }
        return true;
      },
      enter: (e): boolean => {
        const { opened } = this.option();
        if (opened) {
          e.preventDefault();
          this._valueChangeEventHandler(e);
        }
        return true;
      },
    };
  }

  _getDefaultButtons(): TextEditorButtonInfo[] {
    return super._getDefaultButtons().concat([{ name: 'dropDown', Ctor: DropDownButton }]);
  }

  _getDefaultOptions(): TProperties {
    return {
      ...super._getDefaultOptions(),
      value: null,
      onOpened: null,
      onClosed: null,
      opened: false,
      acceptCustomValue: true,
      applyValueMode: 'instantly',
      deferRendering: true,
      activeStateEnabled: true,
      dropDownButtonTemplate: 'dropDownButton',
      fieldTemplate: null,
      valueTemplate: null,
      fieldAddons: null,
      openOnFieldClick: false,
      showDropDownButton: true,
      // eslint-disable-next-line no-void
      buttons: void 0,
      dropDownOptions: { showTitle: false },
      popupPosition: this._getDefaultPopupPosition(),
      onPopupInitialized: null,
      applyButtonText: messageLocalization.format('OK'),
      cancelButtonText: messageLocalization.format('Cancel'),
      buttonsLocation: 'default',
      useHiddenSubmitElement: false,
      validationMessagePosition: 'auto',
      _cached_dropDownOptions: {},
    };
  }

  _setOptionsByReference(): void {
    super._setOptionsByReference();

    extend(this._optionsByReference, {
      value: true,
    });
  }

  _useTemplates(): boolean {
    return true;
  }

  _getDefaultPopupPosition(isRtlEnabled?: boolean): PositionConfig {
    const position = getDefaultAlignment(isRtlEnabled);

    return {
      // @ts-expect-error Should be updated on PositionConfig level
      offset: { h: 0, v: -1 },
      my: `${position} top`,
      at: `${position} bottom`,
      // @ts-expect-error Should be updated on PositionConfig level
      collision: 'flip flip',
    };
  }

  _defaultOptionsRules(): DefaultOptionsRule<TProperties>[] {
    return super._defaultOptionsRules().concat([
      {
        device(device): boolean {
          const isGeneric = device.platform === 'generic';
          return isGeneric;
        },
        // @ts-expect-error Should be updated on PositionConfig level
        options: {
          popupPosition: { offset: { v: 0 } },
        },
      },
    ]);
  }

  _inputWrapper(): dxElementWrapper {
    return this.$element().find(`.${DROP_DOWN_EDITOR_INPUT_WRAPPER}`).first();
  }

  _init(): void {
    super._init();
    this._initVisibilityActions();
    this._initPopupInitializedAction();

    const { rtlEnabled, dropDownOptions } = this.option();

    this._updatePopupPosition(rtlEnabled);
    this._options.cache('dropDownOptions', dropDownOptions);
  }

  _updatePopupPosition(isRtlEnabled?: boolean): void {
    const { my, at } = this._getDefaultPopupPosition(isRtlEnabled);
    const { popupPosition: currentPosition } = this.option();

    this.option('popupPosition', extend({}, currentPosition, { my, at }));
  }

  _initVisibilityActions(): void {
    this._openAction = this._createActionByOption('onOpened', {
      excludeValidators: ['disabled', 'readOnly'],
    });

    this._closeAction = this._createActionByOption('onClosed', {
      excludeValidators: ['disabled', 'readOnly'],
    });
  }

  _initPopupInitializedAction(): void {
    this._popupInitializedAction = this._createActionByOption('onPopupInitialized', {
      excludeValidators: ['disabled', 'readOnly'],
    });
  }

  _initMarkup(): void {
    this._renderSubmitElement();

    super._initMarkup();

    this.$element()
      .addClass(DROP_DOWN_EDITOR_CLASS);

    this.setAria('role', this._getAriaRole());
  }

  _render(): void {
    this._detachFocusEvents();

    super._render();

    this._renderOpenHandler();
    this._attachFocusOutHandler();
    this._renderOpenedState();
  }

  _renderContentImpl(): void {
    const { deferRendering } = this.option();
    if (!deferRendering) {
      this._createPopup();
    }
  }

  _renderInput(): void {
    super._renderInput();
    this._renderTemplateWrapper();
    this._renderFieldAddons();

    this._wrapInput();
    this._setDefaultAria();
  }

  _wrapInput(): void {
    this._$container = this.$element()
      .wrapInner($('<div>').addClass(DROP_DOWN_EDITOR_INPUT_WRAPPER))
      .children()
      .eq(0);
  }

  _getAriaHasPopup(): string {
    return 'true';
  }

  _getAriaAutocomplete(): string {
    return 'none';
  }

  _getAriaRole(): string {
    return 'combobox';
  }

  _setDefaultAria(): void {
    this.setAria({
      haspopup: this._getAriaHasPopup(),
      autocomplete: this._getAriaAutocomplete(),
      role: this._getAriaRole(),
    });
  }

  _hasValue(): boolean {
    const { value } = this.option();

    return Array.isArray(value) ? value.length > 0 : isDefined(value) && value !== '';
  }

  _toggleEmptinessEventHandler(): void {
    if (this._hasValue()) {
      this._toggleEmptiness(false);
      return;
    }

    super._toggleEmptinessEventHandler();
  }

  _readOnlyPropValue(): boolean {
    return !this._isEditable() || super._readOnlyPropValue();
  }

  _cleanFocusState(): void {
    super._cleanFocusState();

    if (this._getFieldTemplate()) {
      this._detachFocusEvents();
    }
  }

  _getFieldTemplate(): FieldTemplate | undefined {
    const { fieldTemplate, fieldAddons } = this.option();

    if (!fieldTemplate || fieldAddons) {
      return;
    }

    // eslint-disable-next-line consistent-return
    return this._getTemplate(fieldTemplate);
  }

  _renderMask(): void {
    if (this._getFieldTemplate()) {
      return;
    }

    super._renderMask();
  }

  _renderField(): void {
    this._renderValueTemplate();

    const fieldAddonsTemplates = this._getFieldAddonsTemplates();

    if (fieldAddonsTemplates) {
      this._renderFieldAddonsContent(fieldAddonsTemplates);

      return;
    }

    const fieldTemplate = this._getFieldTemplate();

    if (fieldTemplate) {
      this._renderTemplatedField(fieldTemplate, this._fieldRenderData());
    }
  }

  _renderPlaceholder(): void {
    const hasFieldTemplate = !!this._getFieldTemplate();

    if (!hasFieldTemplate) {
      super._renderPlaceholder();
    }
  }

  _renderValue(): DeferredObj<unknown> {
    const { useHiddenSubmitElement } = this.option();
    if (useHiddenSubmitElement) {
      this._setSubmitValue();
    }

    const promise = super._renderValue();

    return promise.always(this._renderField.bind(this));
  }

  _getValueTemplate(): FieldTemplate | undefined {
    const { valueTemplate } = this.option();

    if (!valueTemplate || this._getFieldTemplate() || this._isEditable()) {
      return;
    }

    // eslint-disable-next-line consistent-return
    return this._getTemplate(valueTemplate);
  }

  _renderValueTemplate(): void {
    const valueTemplate = this._getValueTemplate();
    const isShown = Boolean(valueTemplate) && this._hasValue();

    this._$valueTemplateWrapper?.remove();
    this._$valueTemplateWrapper = null;
    this.$element().toggleClass(DROP_DOWN_EDITOR_WITH_VALUE_TEMPLATE, isShown);

    if (!isShown || !this._$textEditorInputContainer) {
      return;
    }

    const {
      paddingTop, paddingBottom, paddingInlineStart, paddingInlineEnd,
    } = getWindow().getComputedStyle(this._input().get<HTMLElement>(0));

    this._$valueTemplateWrapper = $('<div>')
      .addClass(DROP_DOWN_EDITOR_VALUE_TEMPLATE_WRAPPER)
      .css({
        paddingTop, paddingBottom, paddingInlineStart, paddingInlineEnd,
      })
      .appendTo(this._$textEditorInputContainer);

    valueTemplate?.render({
      model: this._fieldRenderData(),
      container: getPublicElement(this._$valueTemplateWrapper),
    });
  }

  _getButtonsContainer(): dxElementWrapper | null | undefined {
    const fieldTemplate = this._getFieldTemplate();

    return fieldTemplate ? this._$container : this._$textEditorContainer;
  }

  _renderBeforeFieldAddon(): void {
    if (
      !this._$beforeFieldAddon
      && this._$textEditorContainer
    ) {
      this._$beforeFieldAddon = $('<div>')
        .addClass(DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON)
        .insertBefore(this._$textEditorContainer);
    }
  }

  _renderAfterFieldAddon(): void {
    if (
      !this._$afterFieldAddon
      && this._$textEditorInputContainer
    ) {
      this._$afterFieldAddon = $('<div>')
        .addClass(DROP_DOWN_EDITOR_AFTER_FIELD_ADDON)
        .insertAfter(this._$textEditorInputContainer);
    }
  }

  _renderFieldAddons(): void {
    const { fieldAddons } = this.option();

    if (!fieldAddons) {
      return;
    }

    this._renderBeforeFieldAddon();
    this._renderAfterFieldAddon();
  }

  _renderTemplateWrapper(): void {
    const fieldTemplate = this._getFieldTemplate();

    if (!fieldTemplate) {
      return;
    }

    this._$templateWrapper ??= createTemplateWrapperElement()
      .prependTo(this.$element());
  }

  _renderTemplatedField(fieldTemplate: FieldTemplate, data: TemplateRenderPayload): void {
    const isFocused = focused(this._input());

    this._detachKeyboardEvents();
    this._detachFocusEvents();

    this._$textEditorContainer?.remove();

    const $newTemplateWrapper = createTemplateWrapperElement();
    this._$templateWrapper?.replaceWith($newTemplateWrapper);
    this._$templateWrapper = $newTemplateWrapper;

    const currentRenderContext = Symbol('renderContext');
    this._activeRenderContext = currentRenderContext;

    fieldTemplate.render({
      model: data,
      container: getPublicElement(this._$templateWrapper),
      onRendered: () => {
        if (this._activeRenderContext !== currentRenderContext) {
          return;
        }

        const $input = this._input();

        if (!$input.length) {
          throw errors.Error('E1010');
        }

        this._integrateInput();

        if (!isFocused) {
          return;
        }

        // T1259996
        if (browser.mozilla) {
          const inputElement = $input.get<HTMLInputElement>(0);
          inputElement.focus({ preventScroll: true });
        } else {
          eventsEngine.trigger($input, 'focus');
        }
      },
    });
  }

  _getFieldAddonsTemplates(): FieldAddonsTemplates | null {
    const { fieldAddons } = this.option();

    if (!fieldAddons) {
      return null;
    }

    const { beforeTemplate: before, afterTemplate: after } = fieldAddons;

    const beforeTemplate = before ? this._getTemplate(before) : null;
    const afterTemplate = after ? this._getTemplate(after) : null;

    return {
      beforeTemplate,
      afterTemplate,
    };
  }

  _clearFieldAddons(removeField?: boolean): void {
    this._$beforeFieldAddon?.empty();
    this._$afterFieldAddon?.empty();

    if (removeField) {
      this._$beforeFieldAddon = null;
      this._$afterFieldAddon = null;
    }
  }

  _renderBeforeFieldAddonContent(beforeTemplate?: FieldAddonsTemplates['beforeTemplate'] | null): void {
    if (beforeTemplate && this._$beforeFieldAddon) {
      beforeTemplate.render({
        model: this._fieldRenderData(),
        container: getPublicElement(this._$beforeFieldAddon),
      });
    }
  }

  _renderAfterFieldAddonContent(afterTemplate?: FieldAddonsTemplates['afterTemplate'] | null): void {
    if (afterTemplate && this._$afterFieldAddon) {
      afterTemplate.render({
        model: this._fieldRenderData(),
        container: getPublicElement(this._$afterFieldAddon),
      });
    }
  }

  _renderFieldAddonsContent(fieldAddonsTemplates: FieldAddonsTemplates): void {
    this._clearFieldAddons();

    if (!fieldAddonsTemplates) {
      return;
    }

    const { beforeTemplate, afterTemplate } = fieldAddonsTemplates;

    this._renderBeforeFieldAddonContent(beforeTemplate);
    this._renderAfterFieldAddonContent(afterTemplate);
  }

  _integrateInput(): void {
    const { isValid } = this.option();

    this._renderFocusState();
    this._refreshValueChangeEvent();
    this._refreshEvents();
    this._refreshEmptinessEvent();
    this._setDefaultAria();
    this._setFieldAria();
    this._toggleValidationClasses(!isValid);

    const { _onMarkupRendered: markupRendered } = this.option();

    markupRendered?.();
  }

  _refreshEmptinessEvent(): void {
    eventsEngine.off(this._input(), 'input blur', this._toggleEmptinessEventHandler);
    this._renderEmptinessEvent();
  }

  _fieldRenderData(): Properties['value'] {
    const { value } = this.option();
    return value;
  }

  _initTemplates(): void {
    this._templateManager.addDefaultTemplates({
      dropDownButton: new FunctionTemplate((options) => {
        const $icon = $('<div>').addClass(DROP_DOWN_EDITOR_BUTTON_ICON);
        $(options.container).append($icon);
      }),
    });
    super._initTemplates();
  }

  _renderOpenHandler(): void {
    const $inputWrapper = this._inputWrapper();
    const eventName = addNamespace(clickEventName, this.NAME);
    const { openOnFieldClick } = this.option();

    eventsEngine.off($inputWrapper, eventName);
    eventsEngine.on($inputWrapper, eventName, this._getInputClickHandler(openOnFieldClick));
    this.$element().toggleClass(DROP_DOWN_EDITOR_FIELD_CLICKABLE, openOnFieldClick);

    if (openOnFieldClick) {
      this._openOnFieldClickAction = this._createAction(this._openHandler.bind(this));
    }
  }

  _attachFocusOutHandler(): void {
    if (isIOs) {
      this._detachFocusOutEvents();
      eventsEngine.on(this._inputWrapper(), addNamespace('focusout', this.NAME), (event: DxEvent<FocusEvent>) => {
        const newTarget = event.relatedTarget;
        const { opened } = this.option();
        if (newTarget && opened) {
          const isNewTargetOutside = this._isTargetOutOfComponent(newTarget);
          if (isNewTargetOutside) {
            this.close();
          }
        }
      });
    }
  }

  _isTargetOutOfComponent(newTarget: EventTarget | null): boolean {
    const popupWrapper = this.content ? $(this.content()).closest(`.${DROP_DOWN_EDITOR_OVERLAY}`) : this._$popup;
    // @ts-expect-error Should be fixed on core/renderer level
    const isTargetOutsidePopup = $(newTarget).closest(`.${DROP_DOWN_EDITOR_OVERLAY}`, popupWrapper).length === 0;

    return isTargetOutsidePopup;
  }

  _detachFocusOutEvents(): void {
    if (!isIOs) {
      return;
    }
    eventsEngine.off(this._inputWrapper(), addNamespace('focusout', this.NAME));
  }

  _getInputClickHandler(openOnFieldClick?: boolean): (
    e: DxEvent<PointerInteractionEvent>,
  ) => void {
    return openOnFieldClick
      ? (e: DxEvent<PointerInteractionEvent>): void => { this._executeOpenAction(e); }
      : (): void => { this._focusInput(); };
  }

  _openHandler(): void {
    this._toggleOpenState();
  }

  _executeOpenAction(e: DxEvent<PointerInteractionEvent>): void {
    this._openOnFieldClickAction?.({ event: e });
  }

  _keyboardEventBindingTarget(): dxElementWrapper {
    return this._input();
  }

  _focusInput(): boolean {
    const { disabled, focusStateEnabled } = this.option();
    if (disabled) {
      return false;
    }

    if (focusStateEnabled && !focused(this._input())) {
      this._resetCaretPosition();
      eventsEngine.trigger(this._input(), 'focus');
    }

    return true;
  }

  _resetCaretPosition(ignoreEditable = false): void {
    const inputElement = this._input().get(0);

    if (inputElement) {
      const { value } = inputElement as HTMLInputElement;
      const caretPosition = isDefined(value)
        && (ignoreEditable || this._isEditable()) ? value.length : 0;

      this._caret({ start: caretPosition, end: caretPosition }, true);
    }
  }

  _isEditable(): boolean | undefined {
    const { acceptCustomValue } = this.option();

    return acceptCustomValue;
  }

  _toggleOpenState(isVisible?: boolean): void {
    if (!this._focusInput()) {
      return;
    }

    const { readOnly, opened } = this.option();

    if (!readOnly) {
      this.option('opened', isVisible ?? !opened);
    }
  }

  _getControlsAria(): string | undefined {
    return this._popup && this._popupContentId;
  }

  _renderOpenedState(): void {
    const { opened } = this.option();

    if (opened) {
      this._createPopup();
    }

    this.$element().toggleClass(DROP_DOWN_EDITOR_ACTIVE, opened);
    this._setPopupOption('visible', opened);

    const arias = {
      expanded: opened,
      controls: this._getControlsAria(),
    };

    this.setAria(arias);
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    this.setAria('owns', (opened || undefined) && this._popupContentId, this.$element());
  }

  _createPopup(): void {
    if (this._$popup) {
      return;
    }

    this._$popup = $('<div>').addClass(DROP_DOWN_EDITOR_OVERLAY)
      .appendTo(this.$element());

    this._renderPopup();
    this._renderPopupContent();
    this._setPopupAriaLabel();
  }

  _setPopupAriaLabel(): void {
    const $overlayContent = this._popup?.$overlayContent();

    this.setAria('label', OVERLAY_CONTENT_LABEL, $overlayContent);
  }

  _renderPopupContent(): void {}

  _renderPopup(): void {
    const defaultOptions = this._popupConfig();
    const cachedOptions = this._options.cache('dropDownOptions');
    const popupConfig = extend(defaultOptions, cachedOptions);

    this._popup = this._createComponent(this._$popup as dxElementWrapper, Popup, popupConfig);

    this._popup.on({
      showing: this._popupShowingHandler.bind(this),
      shown: this._popupShownHandler.bind(this),
      hiding: this._popupHidingHandler.bind(this),
      hidden: this._popupHiddenHandler.bind(this),
      contentReady: this._contentReadyHandler.bind(this),
    });

    this._attachPopupKeyHandler();
    this._contentReadyHandler();
    this._setPopupContentId(this._popup.$content());
    this._bindInnerWidgetOptions(this._popup, 'dropDownOptions');
  }

  _attachPopupKeyHandler(): void {
    eventsEngine.on(this._popup?.$overlayContent(), addNamespace('keydown', this.NAME), (e: DxEvent<KeyboardEvent>) => this._popupKeyHandler(e));
  }

  _popupKeyHandler(e: DxEvent<KeyboardEvent>): void {
    // eslint-disable-next-line default-case, @typescript-eslint/switch-exhaustiveness-check
    switch (normalizeKeyName(e)) {
      case 'tab':
        this._popupTabHandler(e);
        break;
      case 'escape':
        this._popupEscHandler();
        break;
    }
  }

  _popupTabHandler(e: DxEvent<KeyboardEvent>): void {
    const $target = $(e.target);
    const moveBackward = e.shiftKey && $target.is(this._getFirstPopupElement());
    const moveForward = !e.shiftKey && $target.is(this._getLastPopupElement());

    if (moveForward || moveBackward) {
      eventsEngine.trigger(this.field(), 'focus');
      e.preventDefault();
    }
  }

  _popupEscHandler(): void {
    eventsEngine.trigger(this._input(), 'focus');
    this.close();
  }

  _setPopupContentId($popupContent?: dxElementWrapper | null): void {
    this._popupContentId = `dx-${new Guid()}`;
    this.setAria('id', this._popupContentId, $popupContent);
  }

  _contentReadyHandler(): void {}

  _popupConfig(): InternalPopupProperties {
    const { popupPosition, dropDownOptions } = this.option();
    const config: InternalPopupProperties = {
      onInitialized: this._getPopupInitializedHandler(),
      position: extend(popupPosition, {
        of: this.$element(),
      }),
      showTitle: dropDownOptions?.showTitle,
      width: getElementWidth(this.$element()),
      height: 'auto',
      shading: false,
      hideOnParentScroll: true,
      hideOnOutsideClick: (
        e: DxEvent<PointerInteractionEvent>,
      ): boolean => this._closeOutsideDropDownHandler(e),
      animation: {
        show: {
          type: 'fade', duration: 0, from: 0, to: 1,
        },
        hide: {
          type: 'fade', duration: 400, from: 1, to: 0,
        },
      },
      deferRendering: false,
      focusStateEnabled: false,
      showCloseButton: false,
      dragEnabled: false,
      toolbarItems: this._getPopupToolbarItems(),
      onPositioned: this._popupPositionedHandler.bind(this),
      fullScreen: false,
      // @ts-expect-error Should be updated on public PopupProperties level
      contentTemplate: null,
      _hideOnParentScrollTarget: this.$element(),
      _wrapperClassExternal: DROP_DOWN_EDITOR_OVERLAY,
      _ignorePreventScrollEventsDeprecation: true,
    };

    return config;
  }

  _popupInitializedHandler(): void {}

  _getPopupInitializedHandler(): (e: PopupInitializedEvent) => void {
    const { onPopupInitialized } = this.option();

    return (e: PopupInitializedEvent) => {
      this._popupInitializedHandler();

      const popup = e.component;

      if (onPopupInitialized && popup) {
        // @ts-expect-error action wrapper adds component/element at runtime
        this._popupInitializedAction({ popup });
      }
    };
  }

  _dimensionChanged(): void {
    // TODO: Use ResizeObserver to hide popup after editor visibility change
    // instead of window's dimension change,
    if (hasWindow() && !this.$element().is(':visible')) {
      this.close();
      return;
    }

    this._updatePopupWidth();
  }

  _updatePopupWidth(): void {
    const width = this._options.cache('dropDownOptions')?.width;

    if (width === undefined) {
      this._setPopupOption('width', getElementWidth(this.$element()));
    }
  }

  _popupPositionedHandler(e: Partial<PositioningEvent>): void {
    const { labelMode, stylingMode } = this.option();

    if (!this._popup) {
      return;
    }

    const $popupOverlayContent = this._popup.$overlayContent();
    const isOverlayFlipped = e.position?.v?.flip;
    const shouldIndentForLabel = labelMode !== 'hidden' && labelMode !== 'outside' && stylingMode === 'outlined';

    if (e.position) {
      $popupOverlayContent.toggleClass(DROP_DOWN_EDITOR_OVERLAY_FLIPPED, isOverlayFlipped);
    }

    if (isOverlayFlipped && shouldIndentForLabel && this._label.isVisible()) {
      const $label = this._label.$element();

      move($popupOverlayContent, {
        top: locate($popupOverlayContent).top - parseInt($label.css('fontSize') ?? '0', 10),
      });
    }
  }

  _popupShowingHandler(): void {}

  _popupHidingHandler(): void {
    this.option('opened', false);
  }

  _popupShownHandler(): void {
    this._openAction();

    this._validationMessage?.option('positionSide', this._getValidationMessagePositionSide());
  }

  _popupHiddenHandler(): void {
    this._closeAction();
    this._validationMessage?.option('positionSide', this._getValidationMessagePositionSide());
  }

  _getValidationMessagePositionSide(): string {
    const { validationMessagePosition } = this.option();

    if (validationMessagePosition && validationMessagePosition !== 'auto') {
      return validationMessagePosition;
    }

    let positionSide = 'bottom';

    if (this._popup?.option('visible')) {
      const myOffset = animationPosition.setup(this.$element());

      const popupOffset = animationPosition.setup(this._popup.$content());

      if (myOffset && popupOffset) {
        const { popupPosition } = this.option();
        // @ts-expect-error Should be updated on PositionConfig level
        positionSide = (myOffset.top + popupPosition.offset.v) > popupOffset.top ? 'bottom' : 'top';
      }
    }

    return positionSide;
  }

  _closeOutsideDropDownHandler(event: DxEvent<PointerInteractionEvent>): boolean {
    const { target } = event;

    const $target = $(target);
    const dropDownButton = this.getButton('dropDown');
    const $dropDownButton = dropDownButton?.$element() as dxElementWrapper;
    const isInputClicked = Boolean($target.closest(this.$element()).length);
    const isDropDownButtonClicked = Boolean($target.closest($dropDownButton).length);
    const isOutsideClick = !isInputClicked && !isDropDownButtonClicked;

    return isOutsideClick;
  }

  _clean(): void {
    this._clearFieldAddons(true);

    this._$popup?.remove();

    this._openOnFieldClickAction = undefined;
    this._$templateWrapper = undefined;
    this._popup = undefined;
    this._$popup = undefined;

    super._clean();
  }

  _setPopupOption(...args: [string, unknown?] | [Record<string, unknown>]): void {
    this._setWidgetOption('_popup', args);
  }

  _validatedOpening(): void {
    const { readOnly } = this.option();
    if (!readOnly) {
      this._toggleOpenState(true);
    }
  }

  _getPopupToolbarItems(): ToolbarItem[] {
    const { applyValueMode } = this.option();

    return applyValueMode === 'useButtons'
      ? this._popupToolbarItemsConfig()
      : [];
  }

  _getFirstPopupElement(): dxElementWrapper {
    return $(this._popup?.getFocusableElements()).first();
  }

  _getLastPopupElement(): dxElementWrapper {
    return $(this._popup?.getFocusableElements()).last();
  }

  _popupToolbarItemsConfig(): PopupToolbarItemConfig[] {
    const { applyButtonText, cancelButtonText } = this.option();
    const buttonsConfig = [
      {
        shortcut: 'done',
        options: {
          onClick: this._applyButtonHandler.bind(this),
          text: applyButtonText,
        },
      },
      {
        shortcut: 'cancel',
        options: {
          onClick: this._cancelButtonHandler.bind(this),
          text: cancelButtonText,
        },
      },
    ];

    return this._applyButtonsLocation(buttonsConfig);
  }

  _applyButtonsLocation(buttonsConfig: PopupToolbarItemConfig[]): PopupToolbarItemConfig[] {
    const { buttonsLocation } = this.option();
    const resultConfig = buttonsConfig;

    if (buttonsLocation !== 'default') {
      const position = splitPair(buttonsLocation);

      resultConfig.forEach((element) => {
        extend(element, {
          toolbar: position[0],
          location: position[1],
        });
      });
    }

    return resultConfig;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _applyButtonHandler(e?: unknown): void {
    this.close();

    const { focusStateEnabled } = this.option();
    if (focusStateEnabled) {
      this.focus();
    }
  }

  _cancelButtonHandler(): void {
    this.close();
    const { focusStateEnabled } = this.option();
    if (focusStateEnabled) {
      this.focus();
    }
  }

  _popupOptionChanged(args: OptionChanged<TProperties>): void {
    const options = Widget.getOptionsFromContainer(args);

    this._setPopupOption(options);

    const optionsKeys = Object.keys(options);

    if (optionsKeys.includes('width') || optionsKeys.includes('height')) {
      this._dimensionChanged();
    }
  }

  _renderSubmitElement(): void {
    const { useHiddenSubmitElement } = this.option();
    if (useHiddenSubmitElement) {
      this._$submitElement = $('<input>')
        .attr('type', 'hidden')
        .appendTo(this.$element());
    }
  }

  _setSubmitValue(): void {
    const { value } = this.option();

    this._getSubmitElement().val(value);
  }

  _getSubmitElement(): dxElementWrapper {
    const { useHiddenSubmitElement } = this.option();
    if (useHiddenSubmitElement) {
      return this._$submitElement as dxElementWrapper;
    }

    return super._getSubmitElement();
  }

  _shouldLogFieldTemplateDeprecationWarning(): boolean {
    return false;
  }

  _setDeprecatedOptions(): void {
    super._setDeprecatedOptions();

    if (this._shouldLogFieldTemplateDeprecationWarning()) {
      extend(this._deprecatedOptions, DROP_DOWN_EDITOR_DEPRECATED_OPTIONS);
    }
  }

  _dispose(): void {
    this._detachFocusOutEvents();
    super._dispose();
  }

  _optionChanged(args: OptionChanged<TProperties>): void {
    const { name, value } = args;

    switch (name) {
      case 'width':
      case 'height':
        super._optionChanged(args);
        this._updatePopupWidth();
        this._popup?.repaint();
        break;
      case 'opened':
        this._renderOpenedState();
        break;
      case 'onOpened':
      case 'onClosed':
        this._initVisibilityActions();
        break;
      case 'onPopupInitialized': // for dashboards
        this._initPopupInitializedAction();
        break;
      case 'fieldAddons':
      case 'fieldTemplate':
      case 'valueTemplate':
      case 'acceptCustomValue':
      case 'openOnFieldClick':
        this._invalidate();
        break;
      case 'dropDownButtonTemplate':
      case 'showDropDownButton':
        this._updateButtons(['dropDown']);
        break;
      case 'dropDownOptions': {
        this._popupOptionChanged(args);
        this._innerWidgetOptionChanged(this._popup, args);
        break;
      }
      case '_cached_dropDownOptions':
        break;
      case 'popupPosition':
        break;
      case 'deferRendering':
        if (hasWindow()) {
          this._createPopup();
        }
        break;
      case 'applyValueMode':
      case 'applyButtonText':
      case 'cancelButtonText':
      case 'buttonsLocation':
        this._setPopupOption('toolbarItems', this._getPopupToolbarItems());
        break;
      case 'useHiddenSubmitElement':
        if (this._$submitElement) {
          this._$submitElement.remove();
          this._$submitElement = undefined;
        }

        this._renderSubmitElement();
        break;
      case 'rtlEnabled':
        this._updatePopupPosition(value as TProperties['rtlEnabled']);
        super._optionChanged(args);
        break;
      default:
        super._optionChanged(args);
    }
  }

  open(): void {
    this.option('opened', true);
  }

  close(): void {
    this.option('opened', false);
  }

  field(): Element {
    return getPublicElement(this._input());
  }

  content(): Element | null {
    return this._popup ? this._popup.content() : null;
  }
}

registerComponent('dxDropDownEditor', DropDownEditor);

export default DropDownEditor;
