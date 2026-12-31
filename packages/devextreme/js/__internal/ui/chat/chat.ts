import { Guid } from '@js/common';
import messageLocalization from '@js/common/core/localization/message';
import type { DataSourceOptions } from '@js/common/data';
import registerComponent from '@js/core/component_registrator';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import { isDefined } from '@js/core/utils/type';
import DataHelperMixin from '@js/data_helper';
import type dxChat from '@js/ui/chat';
import type {
  AttachmentDownloadClickEvent,
  InputFieldTextChangedEvent,
  Message,
  MessageDeletedEvent,
  MessageDeletingEvent,
  MessageEditingStartEvent,
  MessageEnteredEvent,
  MessageUpdatedEvent,
  MessageUpdatingEvent,
  Properties as ChatProperties,
  SendButtonClickEvent,
  SendButtonProperties,
  TypingEndEvent,
  TypingStartEvent,
} from '@js/ui/chat';
import { getGlobalFormatByDataType } from '@ts/core/global_format_config';
import { invokeConditionally } from '@ts/core/utils/conditional_invoke';
import type { OptionChanged } from '@ts/core/widget/types';
import Widget from '@ts/core/widget/widget';
import type { DataHelperMixinMembers } from '@ts/data/types';
import AlertList from '@ts/ui/chat/alertlist';
import ConfirmationPopup from '@ts/ui/chat/confirmationpopup';
import type {
  MessageEnteredEvent as MessageBoxMessageEnteredEvent,
  Properties as MessageBoxProperties,
  TypingStartEvent as MessageBoxTypingStartEvent,
} from '@ts/ui/chat/message_box/message_box';
import MessageBox from '@ts/ui/chat/message_box/message_box';
import type {
  EmptyViewTemplate,
  MessageEditingEvent,
  MessageTemplate,
  Properties as MessageListProperties,
  ToolCallActionsTemplate,
} from '@ts/ui/chat/messagelist';
import MessageList from '@ts/ui/chat/messagelist';
import Suggestions, { type SuggestionsOptions } from '@ts/ui/chat/suggestions';
import type { DataChange } from '@ts/ui/collection/collection_widget.base';
import type DataController from '@ts/ui/collection/data_controller';

export interface Properties extends ChatProperties {
  _inputFieldPlaceholder?: string;
}

const CHAT_CLASS = 'dx-chat';
const TEXTEDITOR_INPUT_CLASS = 'dx-texteditor-input';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
interface Chat extends DataHelperMixinMembers {
  _dataController: DataController;
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
class Chat extends Widget<Properties> {
  _messageBox!: MessageBox;

  _messageList!: MessageList;

  _alertList!: AlertList;

  _suggestions?: Suggestions;

  _messageToEdit?: Message;

  _deleteConfirmationPopup!: ConfirmationPopup;

  _messageToDelete?: Message;

  _messageEnteredAction?: (e: Partial<MessageEnteredEvent>) => void;

  _typingStartAction?: (e: Partial<TypingStartEvent>) => void;

  _typingEndAction?: (e: Partial<TypingEndEvent>) => void;

  _messageEditingStartAction?: (e: Partial<MessageEditingStartEvent>) => void;

  _messageEditCanceledAction?: (e: Partial<MessageEnteredEvent>) => void;

  _messageDeletingAction?: (e: Partial<MessageDeletingEvent>) => void;

  _messageDeletedAction?: (e: Partial<MessageDeletedEvent>) => void;

  _messageUpdatingAction?: (e: Partial<MessageUpdatingEvent>) => void;

  _messageUpdatedAction?: (e: Partial<MessageUpdatedEvent>) => void;

  _attachmentDownloadAction?: (e: Partial<AttachmentDownloadClickEvent>) => void;

  _inputFieldTextChangedAction?: (e: Partial<InputFieldTextChangedEvent>) => void;

  _sendButtonAction?: (e: Partial<SendButtonClickEvent>) => void;

  _getDefaultOptions(): Properties {
    return {
      ...super._getDefaultOptions(),
      activeStateEnabled: true,
      alerts: [],
      dataSource: null,
      dayHeaderFormat: getGlobalFormatByDataType('date') ?? 'shortdate',
      editing: {
        allowUpdating: false,
        allowDeleting: false,
      },
      emptyViewTemplate: null,
      fileUploaderOptions: undefined,
      focusStateEnabled: true,
      hoverStateEnabled: true,
      inputFieldText: '',
      items: [],
      messageTemplate: null,
      messageTimestampFormat: getGlobalFormatByDataType('time') ?? 'shorttime',
      reloadOnChange: true,
      showAvatar: true,
      showDayHeaders: true,
      showMessageTimestamp: true,
      showUserName: true,
      speechToTextEnabled: false,
      speechToTextOptions: undefined,
      typingUsers: [],
      user: { id: new Guid().toString() },
      sendButtonOptions: {
        icon: 'arrowright',
        action: 'send',
        onClick: undefined,
      },
      suggestions: undefined,
      toolCallOptions: {
        showInMessageTemplate: false,
        expandAll: false,
      },
      toolCallActionsTemplate: null,
      onMessageDeleted: undefined,
      onMessageDeleting: undefined,
      onMessageEditCanceled: undefined,
      onMessageEditingStart: undefined,
      onMessageEntered: undefined,
      onTypingEnd: undefined,
      onTypingStart: undefined,
      onAttachmentDownloadClick: undefined,
      onInputFieldTextChanged: undefined,
      _inputFieldPlaceholder: undefined,
    };
  }

  _init(): void {
    super._init();

    this._initDataController();
    this._refreshDataSource();

    this._createMessageEnteredAction();
    this._createMessageEditingStartAction();
    this._createMessageEditCanceledAction();
    this._createMessageDeletingAction();
    this._createMessageDeletedAction();
    this._createMessageUpdatingAction();
    this._createMessageUpdatedAction();
    this._createTypingStartAction();
    this._createTypingEndAction();
    this._createAttachmentDownloadAction();
    this._createInputFieldTextChangedAction();
    this._createSendButtonAction();
  }

  _dataSourceLoadErrorHandler(): void {
    this.option('items', []);
  }

  _dataSourceChangedHandler(
    newItems: Message[],
    e?: { changes?: DataChange<Message>[] },
  ): void {
    if (e?.changes) {
      this._messageList._modifyByChanges(e.changes);

      this._setOptionWithoutOptionChange('items', newItems.slice());
      this._messageList._setOptionWithoutOptionChange('items', newItems.slice());

      this._messageList._toggleEmptyView();
    } else {
      this.option('items', newItems.slice());
    }
  }

  _dataSourceLoadingChangedHandler(isLoading: boolean): void {
    this._messageList?.option('isLoading', isLoading);
  }

  _dataSourceOptions(): DataSourceOptions {
    return { paginate: false };
  }

  _initMarkup(): void {
    $(this.element()).addClass(CHAT_CLASS);

    super._initMarkup();

    this._renderMessageList();
    this._renderAlertList();
    this._renderSuggestions();
    this._renderMessageBox();

    this._updateRootAria();
    this._updateMessageBoxAria();
  }

  _renderMessageList(): void {
    const $messageList = $('<div>');

    this.$element().append($messageList);

    this._messageList = this._createComponent(
      $messageList,
      MessageList,
      this._getMessageListOptions(),
    );
  }

  _getMessageListOptions(): MessageListProperties {
    const {
      items = [],
      user,
      showDayHeaders = false,
      showAvatar = false,
      showUserName = false,
      showMessageTimestamp = false,
      dayHeaderFormat,
      messageTimestampFormat,
      toolCallOptions,
      typingUsers = [],
    } = this.option();

    const isLoading = this._dataController.isLoading();
    const currentUserId = user?.id;
    const onAttachmentDownloadClick = this._getAttachmentDownloadHandler();

    const options: MessageListProperties = {
      items,
      currentUserId,
      allowUpdating: (message: Message): boolean => this._allowEditAction(message),
      allowDeleting: (message: Message): boolean => this._allowDeleteAction(message),
      isEditActionDisabled: (message) => this._messageToEdit === message,
      messageTemplate: this._getMessageTemplate(),
      toolCallActionsTemplate: this._getToolCallActionsTemplate(),
      emptyViewTemplate: this._getEmptyViewTemplate(),
      showDayHeaders,
      showAvatar,
      showUserName,
      showMessageTimestamp,
      dayHeaderFormat,
      messageTimestampFormat,
      toolCallOptions,
      typingUsers,
      isLoading,
      onMessageEditingStart: (e) => {
        this._messageEditingStartHandler(e);

        return () => this.focus();
      },
      onMessageDeleting: (e) => {
        this._messageDeletingHandler(e);
      },
      onEscapeKeyPressed: () => {
        this.focus();
      },
      onAttachmentDownloadClick,
    };

    return options;
  }

  _getAttachmentDownloadHandler(): ((e: AttachmentDownloadClickEvent) => void) | undefined {
    if (!this.hasActionSubscription('onAttachmentDownloadClick')) {
      return;
    }

    // eslint-disable-next-line consistent-return
    return (e: AttachmentDownloadClickEvent): void => { this._attachmentDownloadAction?.(e); };
  }

  on(eventName: string, ...args: unknown[]): this {
    // @ts-expect-error ts-error
    const result = super.on.apply(this, [eventName, ...args]);

    if (eventName === 'attachmentDownloadClick') {
      this._updateAttachmentDownloadHandler();
    }

    return result;
  }

  off(eventName: string, ...args: unknown[]): this {
    // @ts-expect-error ts-error
    const result = super.off.apply(this, [eventName, ...args]);

    if (eventName === 'attachmentDownloadClick') {
      this._updateAttachmentDownloadHandler();
    }

    return result;
  }

  _updateAttachmentDownloadHandler(): void {
    this._messageList?.option('onAttachmentDownloadClick', this._getAttachmentDownloadHandler());
  }

  protected _allowEditAction(message: Message): boolean {
    const { editing } = this.option();

    if (!editing) {
      return false;
    }

    const { allowUpdating } = editing;

    if (typeof allowUpdating === 'function') {
      return allowUpdating({
        component: this as unknown as dxChat,
        message,
      });
    }
    return allowUpdating ?? false;
  }

  protected _allowDeleteAction(message: Message): boolean {
    const { editing } = this.option();
    if (!editing) {
      return false;
    }

    const { allowDeleting } = editing;

    if (typeof allowDeleting === 'function') {
      return allowDeleting({
        component: this as unknown as dxChat,
        message,
      });
    }
    return allowDeleting ?? false;
  }

  _getRenderTemplateFunction(optionName: 'messageTemplate'): MessageTemplate;
  _getRenderTemplateFunction(optionName: 'emptyViewTemplate'): EmptyViewTemplate;
  _getRenderTemplateFunction(
    optionName: 'messageTemplate' | 'emptyViewTemplate',
  ): MessageTemplate | EmptyViewTemplate {
    const { [optionName]: templateOption } = this.option();

    if (templateOption) {
      return (data, $container): void => {
        const template = this._getTemplateByOption(optionName);
        const dataFieldName = optionName === 'messageTemplate' ? 'message' : 'texts';

        template.render({
          container: $container,
          model: {
            component: this,
            [dataFieldName]: data,
          },
        });
      };
    }

    return null;
  }

  _getMessageTemplate(): MessageTemplate {
    return this._getRenderTemplateFunction('messageTemplate');
  }

  _getToolCallActionsTemplate(): ToolCallActionsTemplate {
    const { toolCallActionsTemplate } = this.option();

    if (!toolCallActionsTemplate) {
      return null;
    }

    return ({ message, toolCall }, container): void => {
      const template = this._getTemplateByOption('toolCallActionsTemplate');

      template.render({
        container,
        model: { component: this, message, toolCall },
      });
    };
  }

  _getEmptyViewTemplate(): EmptyViewTemplate {
    return this._getRenderTemplateFunction('emptyViewTemplate');
  }

  _messageEditingStartHandler(e: MessageEditingEvent): void {
    if (this._messageToEdit) {
      this._messageEditCanceledAction?.({ message: this._messageToEdit });
    }

    const messageEditingStartArgs = {
      message: e.message,
      cancel: false,
    };

    this._messageEditingStartAction?.(messageEditingStartArgs);

    invokeConditionally(
      messageEditingStartArgs.cancel,
      () => {
        this._messageBox.option('previewText', e.message.text);
        this._messageBox.resetFileUploader();
        this._messageBox.toggleAttachButtonVisibleState(false);
        this._messageToEdit = e.message;
      },
    );
  }

  _messageEditCanceledHandler(): void {
    if (this._messageToEdit) {
      this._messageEditCanceledAction?.({ message: this._messageToEdit });
      this._messageToEdit = undefined;
    }

    this._messageBox.toggleAttachButtonVisibleState(true);
  }

  _showDeleteConfirmationPopup(e: Pick<MessageDeletingEvent, 'message'>): void {
    this._messageToDelete = e.message;

    if (!this._deleteConfirmationPopup) {
      this._deleteConfirmationPopup = new ConfirmationPopup(
        this.$element(),
        {
          onApplyButtonClick: (): void => {
            if (this._messageToEdit === this._messageToDelete) {
              this._messageBox.option('previewText', '');
              this._messageEditCanceledAction?.({ message: this._messageToEdit });
              this._messageToEdit = undefined;
            }

            this._messageDeletedAction?.({
              message: this._messageToDelete,
            });
          },
          rtlEnabled: this.option().rtlEnabled,
          onHidden: (): void => {
            this._messageToDelete = undefined;
            this._focusTarget()[0].focus();
          },
        },
      );
    }

    this._deleteConfirmationPopup.show();
  }

  _messageDeletingHandler(e: Pick<MessageDeletingEvent, 'message'>): void {
    const { message } = e;

    const messageDeletingArgs: Pick<MessageDeletingEvent, 'message' | 'cancel'> = {
      message,
      cancel: false,
    };

    this._messageDeletingAction?.(messageDeletingArgs);

    invokeConditionally(
      messageDeletingArgs.cancel,
      () => {
        this._showDeleteConfirmationPopup(messageDeletingArgs);
      },
    );
  }

  _messageUpdatingHandler(e: { text: string }): void {
    const { text } = e;

    const eventArgs: MessageUpdatingEvent = {
      // @ts-expect-error
      message: this._messageToEdit,
      text,
      cancel: false,
    };

    this._messageUpdatingAction?.(eventArgs);

    invokeConditionally(
      eventArgs.cancel,
      () => {
        this._messageBox.option('previewText', '');
        this._messageBox.toggleAttachButtonVisibleState(true);
        this._messageUpdatedAction?.(eventArgs);
        this._messageToEdit = undefined;
      },
    );
  }

  _renderAlertList(): void {
    const $errors = $('<div>');

    this.$element().append($errors);

    const { alerts = [] } = this.option();

    this._alertList = this._createComponent($errors, AlertList, {
      items: alerts,
    });
  }

  _getSuggestionsConfiguration(): SuggestionsOptions {
    const {
      activeStateEnabled,
      focusStateEnabled,
      hoverStateEnabled,
      rtlEnabled,
      suggestions,
    } = this.option();

    const hasSuggestionOptions = Boolean(Object.keys(suggestions ?? {}).length);

    if (!hasSuggestionOptions) {
      return {};
    }

    const config: SuggestionsOptions = {
      activeStateEnabled,
      focusStateEnabled,
      hoverStateEnabled,
      rtlEnabled,
      ...suggestions,
    };

    return config;
  }

  _renderSuggestions(): void {
    this._suggestions = new Suggestions(this.$element(), this._getSuggestionsConfiguration());
  }

  _renderMessageBox(): void {
    const {
      activeStateEnabled,
      fileUploaderOptions,
      focusStateEnabled,
      hoverStateEnabled,
      inputFieldText,
      speechToTextEnabled,
      speechToTextOptions,
      _inputFieldPlaceholder: inputFieldPlaceholder,
    } = this.option();

    const sendButtonOptions = this._getSendButtonOptionsWithAction();

    const $messageBox = $('<div>');

    this.$element().append($messageBox);

    const configuration: MessageBoxProperties = {
      activeStateEnabled,
      fileUploaderOptions,
      focusStateEnabled,
      hoverStateEnabled,
      text: inputFieldText,
      placeholder: inputFieldPlaceholder,
      speechToTextEnabled,
      speechToTextOptions,
      sendButtonOptions,
      onMessageEntered: (e) => {
        this._messageEnteredHandler(e);
      },
      onTypingStart: (e) => {
        this._typingStartHandler(e);
      },
      onTypingEnd: () => {
        this._typingEndHandler();
      },
      onMessageEditCanceled: () => {
        this._messageEditCanceledHandler();
      },
      onMessageUpdating: (e) => {
        this._messageUpdatingHandler(e);
      },
      onOptionChanged: ({ name, value }) => {
        if (name === 'text') {
          this.option('inputFieldText', value);
        }
      },
      onTextChanged: (e) => {
        this._inputFieldTextChangedAction?.(e);
      },
    };

    this._messageBox = this._createComponent($messageBox, MessageBox, configuration);
  }

  _updateRootAria(): void {
    const aria = {
      role: 'group',
      label: messageLocalization.format('dxChat-elementAriaLabel'),
    };

    this.setAria(aria, this.$element());
  }

  _updateMessageBoxAria(): void {
    const emptyViewId = this._messageList.getEmptyViewId();

    this._messageBox.updateInputAria(emptyViewId);
  }

  _createMessageEnteredAction(): void {
    this._messageEnteredAction = this._createActionByOption(
      'onMessageEntered',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageEditingStartAction(): void {
    this._messageEditingStartAction = this._createActionByOption(
      'onMessageEditingStart',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageEditCanceledAction(): void {
    this._messageEditCanceledAction = this._createActionByOption(
      'onMessageEditCanceled',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageDeletingAction(): void {
    this._messageDeletingAction = this._createActionByOption(
      'onMessageDeleting',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageDeletedAction(): void {
    this._messageDeletedAction = this._createActionByOption(
      'onMessageDeleted',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageUpdatingAction(): void {
    this._messageUpdatingAction = this._createActionByOption(
      'onMessageUpdating',
      { excludeValidators: ['disabled'] },
    );
  }

  _createMessageUpdatedAction(): void {
    this._messageUpdatedAction = this._createActionByOption(
      'onMessageUpdated',
      { excludeValidators: ['disabled'] },
    );
  }

  _createTypingStartAction(): void {
    this._typingStartAction = this._createActionByOption(
      'onTypingStart',
      { excludeValidators: ['disabled'] },
    );
  }

  _createTypingEndAction(): void {
    this._typingEndAction = this._createActionByOption(
      'onTypingEnd',
      { excludeValidators: ['disabled'] },
    );
  }

  _createAttachmentDownloadAction(): void {
    this._attachmentDownloadAction = this._createActionByOption(
      'onAttachmentDownloadClick',
      { excludeValidators: ['disabled'] },
    );
  }

  _createInputFieldTextChangedAction(): void {
    this._inputFieldTextChangedAction = this._createActionByOption(
      'onInputFieldTextChanged',
      { excludeValidators: ['disabled'] },
    );
  }

  _createSendButtonAction(): void {
    const { sendButtonOptions } = this.option();

    this._sendButtonAction = this._createAction(sendButtonOptions?.onClick, { excludeValidators: ['disabled'] });
  }

  _getSendButtonOptionsWithAction(): SendButtonProperties | undefined {
    const { sendButtonOptions } = this.option();

    return {
      ...sendButtonOptions,
      onClick: this._sendButtonAction,
    };
  }

  _messageEnteredHandler(e: MessageBoxMessageEnteredEvent): void {
    const { text, event, attachments } = e;
    const { user } = this.option();

    const message: Message = {
      timestamp: new Date(),
      author: user,
      text,
    };

    if (attachments) {
      message.attachments = attachments;
    }

    const dataSource = this.getDataSource();

    if (isDefined(dataSource)) {
      dataSource.store().insert(message).done(() => {
        const { reloadOnChange } = this.option();

        if (reloadOnChange) {
          dataSource.reload();
        }
      });
    }

    this._messageEnteredAction?.({ message, event });
  }

  _typingStartHandler(e: MessageBoxTypingStartEvent): void {
    const { event } = e;
    const { user } = this.option();

    this._typingStartAction?.({ user, event });
  }

  _typingEndHandler(): void {
    const { user } = this.option();

    this._typingEndAction?.({ user });
  }

  _focusTarget(): dxElementWrapper {
    const $messageBox = this._messageBox ? $(this._messageBox.element()) : $();

    return $messageBox.find(`.${TEXTEDITOR_INPUT_CLASS}`);
  }

  _optionChanged(args: OptionChanged<Properties>): void {
    const { name, fullName, value } = args;

    switch (name) {
      case 'activeStateEnabled':
      case 'focusStateEnabled':
      case 'hoverStateEnabled':
        this._suggestions?.updateOptions(this._getSuggestionsConfiguration());
        this._messageBox.option(name, value);
        super._optionChanged(args);
        break;
      case 'speechToTextEnabled':
      case 'speechToTextOptions':
      case 'fileUploaderOptions':
        this._messageBox.option(fullName, value);
        break;
      case 'user': {
        const author = value as ChatProperties[typeof name];

        this._messageList.option('currentUserId', author?.id);
        break;
      }
      case 'editing':
        break;
      case 'inputFieldText':
        this._messageBox.option('text', value);
        break;
      case '_inputFieldPlaceholder':
        this._messageBox.option('placeholder', value);
        break;
      case 'items':
        this._messageList.option(name, this.option('items'));
        this._updateMessageBoxAria();
        break;
      case 'dataSource':
        this._refreshDataSource();
        break;
      case 'alerts':
        this._alertList.option('items', value ?? []);
        break;
      case 'onMessageEntered':
        this._createMessageEnteredAction();
        break;
      case 'onMessageUpdating':
        this._createMessageEditCanceledAction();
        break;
      case 'onMessageUpdated':
        this._createMessageEditCanceledAction();
        break;
      case 'onMessageEditingStart':
        this._createMessageEditingStartAction();
        break;
      case 'onMessageEditCanceled':
        this._createMessageEditCanceledAction();
        break;
      case 'onMessageDeleting':
        this._createMessageDeletingAction();
        break;
      case 'onMessageDeleted':
        this._createMessageDeletedAction();
        break;
      case 'onTypingStart':
        this._createTypingStartAction();
        break;
      case 'onTypingEnd':
        this._createTypingEndAction();
        break;
      case 'onAttachmentDownloadClick':
        this._createAttachmentDownloadAction();
        this._updateAttachmentDownloadHandler();
        break;
      case 'onInputFieldTextChanged':
        this._createInputFieldTextChangedAction();
        break;
      case 'showDayHeaders':
      case 'showAvatar':
      case 'showUserName':
      case 'showMessageTimestamp':
        this._messageList.option(name, !!value);
        break;
      case 'dayHeaderFormat':
      case 'messageTimestampFormat':
      case 'typingUsers':
        this._messageList.option(name, value);
        break;
      case 'messageTemplate':
        this._messageList.option(name, this._getMessageTemplate());
        break;
      case 'emptyViewTemplate':
        this._messageList.option(name, this._getEmptyViewTemplate());
        break;
      case 'toolCallActionsTemplate':
        this._messageList.option(name, this._getToolCallActionsTemplate());
        break;
      case 'toolCallOptions':
        this._messageList.option(name, this.option(name));
        break;
      case 'reloadOnChange':
        break;
      case 'sendButtonOptions':
        this._createSendButtonAction();
        this._messageBox.option(name, this._getSendButtonOptionsWithAction());
        break;
      case 'suggestions':
        this._suggestions?.updateOptions(this._getSuggestionsConfiguration());
        break;
      case 'rtlEnabled':
        this._suggestions?.updateOptions(this._getSuggestionsConfiguration());
        super._optionChanged(args);
        break;
      default:
        super._optionChanged(args);
    }
  }

  _insertNewItem(item: Message): void {
    const { items } = this.option();

    const newItems = [...items ?? [], item];
    this.option('items', newItems);
  }

  renderMessage(message: Message = {}): void {
    this._insertNewItem(message);
  }

  _dispose(): void {
    this._suggestions?.dispose();
    this._deleteConfirmationPopup?.dispose();
    super._dispose();
  }
}

Chat.include(DataHelperMixin);

registerComponent('dxChat', Chat);

export default Chat;
