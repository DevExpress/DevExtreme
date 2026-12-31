import messageLocalization from '@js/common/core/localization/message';
import Guid from '@js/core/guid';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import Accordion from '@js/ui/accordion';
import type { ToolCall } from '@js/ui/chat';
import { ICON_CLASS } from '@ts/core/utils/icon';
import { stringifyValue } from '@ts/core/utils/string';
import type { DOMComponentProperties } from '@ts/core/widget/dom_component';
import DOMComponent from '@ts/core/widget/dom_component';
import type { OptionChanged } from '@ts/core/widget/types';
import ToolCallTextArea from '@ts/ui/chat/tool_call_view/tool_call_text_area';

type ToolCallId = ToolCall['id'];

export interface ToolCallViewProperties extends DOMComponentProperties<ToolCallView> {
  toolCalls?: ToolCall[];
  expandAll?: boolean;
  expandedState?: Map<ToolCallId, boolean>;
  actionsTemplate?: (toolCall: ToolCall, container: Element) => void;
}

export const CHAT_TOOL_CALL_CLASSES = {
  view: 'dx-chat-tool-call-view',
  header: 'dx-chat-tool-call-header',
  icon: 'dx-chat-tool-call-icon',
  name: 'dx-chat-tool-call-name',
  errorTag: 'dx-chat-tool-call-error-tag',
  statusTag: 'dx-chat-tool-call-status-tag',
  pendingTag: 'dx-chat-tool-call-pending-tag',
  rejectedTag: 'dx-chat-tool-call-rejected-tag',
  actions: 'dx-chat-tool-call-actions',
  field: 'dx-chat-tool-call-field',
  fieldLabel: 'dx-chat-tool-call-field-label',
  arguments: 'dx-chat-tool-call-arguments',
  result: 'dx-chat-tool-call-result',
  error: 'dx-chat-tool-call-error',
};

const isJsonText = (value: string): boolean => {
  try {
    return typeof JSON.parse(value) === 'object';
  } catch {
    return false;
  }
};

const getValueDirection = (value: unknown): string => (
  typeof value === 'string' && !isJsonText(value) ? 'auto' : 'ltr'
);

class ToolCallView extends DOMComponent<ToolCallView, ToolCallViewProperties> {
  _accordion?: Accordion;

  _getDefaultOptions(): ToolCallViewProperties {
    return {
      ...super._getDefaultOptions(),
      toolCalls: [],
      expandAll: false,
    };
  }

  _initMarkup(): void {
    this.$element().addClass(CHAT_TOOL_CALL_CLASSES.view);

    super._initMarkup();

    this._renderToolCalls();
  }

  _renderToolCalls(): void {
    const { toolCalls = [], expandAll, expandedState } = this.option();

    if (toolCalls.length > 1) {
      this._renderHeader(toolCalls);
    }

    const items = toolCalls.map((call) => ({ title: call.name, call }));

    const isExpanded = (call: ToolCall): boolean => call.expanded
      ?? expandedState?.get(call.id)
      ?? (call.status === 'pending' || !!expandAll);

    this._accordion = this._createComponent($('<div>').appendTo(this.$element()), Accordion, {
      dataSource: items,
      collapsible: true,
      multiple: true,
      focusStateEnabled: false,
      selectedItems: items.filter(({ call }) => isExpanded(call)),
      itemTitleTemplate: ({ call }: { call: ToolCall }, _: number, element: Element): void => {
        this._renderTitle(call, element);
      },
      itemTemplate: ({ call }: { call: ToolCall }, _: number, element: Element): void => {
        this._renderBody(call, element);
      },
    });
  }

  _renderHeader(toolCalls: ToolCall[]): void {
    $('<div>')
      .addClass(CHAT_TOOL_CALL_CLASSES.header)
      .text(messageLocalization.format('dxChat-toolCallsTitle', toolCalls.length))
      .appendTo(this.$element());
  }

  _renderTitle(call: ToolCall, container: Element): void {
    const $container = $(container);

    $('<span>')
      .addClass(ICON_CLASS)
      .addClass(`${ICON_CLASS}-wrench`)
      .addClass(CHAT_TOOL_CALL_CLASSES.icon)
      .appendTo($container);

    $('<span>')
      .addClass(CHAT_TOOL_CALL_CLASSES.name)
      .text(call.name)
      .appendTo($container);

    switch (call.status) {
      case 'error':
        this._renderErrorTag(messageLocalization.format('dxChat-toolCallError'), $container);
        break;
      case 'pending':
        this._renderStatusTag(messageLocalization.format('dxChat-toolCallPending'), CHAT_TOOL_CALL_CLASSES.pendingTag, $container);
        break;
      case 'rejected':
        this._renderStatusTag(messageLocalization.format('dxChat-toolCallRejected'), CHAT_TOOL_CALL_CLASSES.rejectedTag, $container);
        break;
      default:
        break;
    }
  }

  _renderStatusTag(text: string, tagClass: string, $container: dxElementWrapper): void {
    $('<span>')
      .addClass(CHAT_TOOL_CALL_CLASSES.statusTag)
      .addClass(tagClass)
      .text(text)
      .appendTo($container);
  }

  getExpandedState(): Map<ToolCallId, boolean> {
    const state = new Map<ToolCallId, boolean>();
    const { toolCalls = [] } = this.option();
    const selected = (this._accordion?.option('selectedItems') ?? []) as { call: ToolCall }[];

    toolCalls.forEach((call) => {
      if (call.id !== undefined) {
        state.set(call.id, selected.some((item) => item.call === call));
      }
    });

    return state;
  }

  _renderErrorTag(text: string, $container: dxElementWrapper): void {
    $('<span>')
      .addClass(CHAT_TOOL_CALL_CLASSES.errorTag)
      .text(text)
      .appendTo($container);
  }

  _renderBody(call: ToolCall, container: Element): void {
    const hasArguments = !!call.arguments && Object.keys(call.arguments).length > 0;
    const hasResult = call.result !== undefined && call.result !== '';

    if (hasArguments) {
      this._renderField(
        container,
        CHAT_TOOL_CALL_CLASSES.arguments,
        messageLocalization.format('dxChat-toolCallArgumentsLabel'),
        stringifyValue(call.arguments),
        getValueDirection(call.arguments),
      );
    }

    if (hasResult) {
      this._renderField(
        container,
        CHAT_TOOL_CALL_CLASSES.result,
        messageLocalization.format('dxChat-toolCallResultLabel'),
        stringifyValue(call.result),
        getValueDirection(call.result),
        call.status === 'error',
      );
    }

    this._renderActions(call, container);
  }

  _renderActions(call: ToolCall, container: Element): void {
    const { actionsTemplate } = this.option();

    if (!actionsTemplate) {
      return;
    }

    const $actions = $('<div>')
      .addClass(CHAT_TOOL_CALL_CLASSES.actions)
      .appendTo(container);

    actionsTemplate(call, $actions.get(0));
  }

  _renderField(
    container: Element,
    fieldClass: string,
    labelText: string,
    value: string,
    direction: string,
    isError = false,
  ): void {
    const inputId = `dx-${new Guid()}`;
    const $field = $('<div>')
      .addClass(CHAT_TOOL_CALL_CLASSES.field)
      .addClass(fieldClass)
      .appendTo(container);

    $('<label>')
      .attr('for', inputId)
      .addClass(CHAT_TOOL_CALL_CLASSES.fieldLabel)
      .text(labelText)
      .appendTo($field);

    this._createComponent($('<div>').appendTo($field), ToolCallTextArea, {
      value,
      readOnly: true,
      stylingMode: 'outlined',
      autoResizeEnabled: true,
      focusStateEnabled: false,
      hoverStateEnabled: false,
      inputAttr: { id: inputId, dir: direction },
      elementAttr: isError ? { class: CHAT_TOOL_CALL_CLASSES.error } : {},
    });
  }

  _clean(): void {
    this.$element().empty();

    super._clean();
  }

  _optionChanged(args: OptionChanged<ToolCallViewProperties>): void {
    const { name } = args;

    switch (name) {
      case 'toolCalls':
      case 'expandAll':
      case 'expandedState':
      case 'actionsTemplate':
        this._invalidate();
        break;
      default:
        super._optionChanged(args);
    }
  }
}

export default ToolCallView;
