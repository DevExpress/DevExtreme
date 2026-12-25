import {
  afterEach, beforeAll, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import fx from '@js/common/core/animation/fx';
import $ from '@js/core/renderer';
import ArrayStore from '@js/data/array_store';
import DataSource from '@js/data/data_source';
import type {
  Properties, TextMessage, ToolCall, ToolCallActionsTemplateData,
} from '@js/ui/chat';
import Chat from '@js/ui/chat';
import { CHAT_TOOL_CALL_CLASSES } from '@ts/ui/chat/tool_call_view/tool_call_view';

import { ChatModel } from './__mock__/model/chat/chat';

const USER = { id: 'user' };
const ASSISTANT = { id: 'assistant' };

const PENDING: ToolCall = {
  id: 'call-1', name: 'deleteFile', arguments: { path: '/report.pdf' }, status: 'pending',
};

const chats: Chat[] = [];

const createChat = (options: Partial<Properties>): { chat: ChatModel; instance: Chat } => {
  const $element = $('<div>').appendTo(document.body);
  const instance = new Chat($element.get<HTMLElement>(0), { user: USER, ...options });

  chats.push(instance);

  return { chat: new ChatModel($element.get<HTMLElement>(0)), instance };
};

const createMessage = (toolCalls: ToolCall[]): TextMessage => ({
  id: 1, author: ASSISTANT, text: 'Answer', toolCalls,
});

const getTagText = (chat: ChatModel, tagClass: string): string | null => chat.getElement()
  .querySelector(`.${tagClass}`)?.textContent ?? null;

describe('Chat tool call confirmation (spike)', () => {
  beforeAll(() => {
    fx.off = true;
  });

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    chats.forEach((instance) => instance.dispose());
    chats.length = 0;
    document.body.innerHTML = '';
    jest.useRealTimers();
  });

  it('should show the pending tag and expand a pending call', () => {
    const { chat } = createChat({ items: [createMessage([PENDING])] });
    const [call] = chat.getMessageBubble(0).getToolCalls();

    expect(getTagText(chat, CHAT_TOOL_CALL_CLASSES.pendingTag)).toBe('Waiting for approval');
    expect(call.isExpanded()).toBe(true);
  });

  it('should show the rejected tag and keep a rejected call collapsed', () => {
    const { chat } = createChat({ items: [createMessage([{ ...PENDING, status: 'rejected' }])] });
    const [call] = chat.getMessageBubble(0).getToolCalls();

    expect(getTagText(chat, CHAT_TOOL_CALL_CLASSES.rejectedTag)).toBe('Rejected');
    expect(call.isExpanded()).toBe(false);
  });

  it('should render toolCallActionsTemplate in a call when the call is expanded', () => {
    const calls: ToolCallActionsTemplateData[] = [];
    const message = createMessage([PENDING, { name: 'getWeather', status: 'success' }]);
    const { chat } = createChat({
      items: [message],
      toolCallActionsTemplate: (data, element) => {
        calls.push(data);
        $(element).append($('<button>').text(`Approve ${data.toolCall.name}`));
      },
    });

    const getActions = (): NodeListOf<Element> => chat.getElement()
      .querySelectorAll(`.${CHAT_TOOL_CALL_CLASSES.actions}`);

    expect(getActions().length).toBe(1);
    expect(getActions()[0].textContent).toBe('Approve deleteFile');

    chat.getMessageBubble(0).getToolCalls()[1].toggle();

    expect(getActions().length).toBe(2);
    expect(calls[1].toolCall).toBe(message.toolCalls?.[1]);
    expect(calls[0].message).toBe(message);
    expect(calls[0].toolCall).toBe(message.toolCalls?.[0]);
  });

  it('should pass the updated toolCalls to the templates after a partial store update of an inserted message', () => {
    const store = new ArrayStore({ key: 'id', data: [] });
    const dataSource = new DataSource({ store, paginate: false, pushAggregationTimeout: 0 });
    const messageTemplateCalls: (TextMessage | undefined)[] = [];
    const actionsTemplateCalls: ToolCallActionsTemplateData[] = [];

    createChat({
      dataSource,
      reloadOnChange: false,
      toolCallOptions: { showInMessageTemplate: true },
      messageTemplate: ({ message }) => { messageTemplateCalls.push(message); },
      toolCallActionsTemplate: (data) => { actionsTemplateCalls.push(data); },
    });

    jest.runAllTimers();

    store.push([{ type: 'insert', data: createMessage([PENDING]) }]);
    jest.runAllTimers();

    const updated = { ...PENDING, status: 'success' as const };

    store.push([{ type: 'update', key: 1, data: { toolCalls: [updated] } }]);
    jest.runAllTimers();

    expect(messageTemplateCalls.at(-1)?.toolCalls).toEqual([updated]);
    expect(actionsTemplateCalls.at(-1)?.message.toolCalls).toEqual([updated]);
  });

  it('should keep the expanded state of a call with id after an update of toolCalls', () => {
    const store = new ArrayStore({ key: 'id', data: [createMessage([PENDING])] });
    const dataSource = new DataSource({ store, paginate: false, pushAggregationTimeout: 0 });
    const { chat } = createChat({ dataSource, reloadOnChange: false });

    jest.runAllTimers();

    store.push([{
      type: 'update', key: 1, data: { toolCalls: [{ ...PENDING, status: 'success', result: 'Deleted' }] },
    }]);
    jest.runAllTimers();

    const [call] = chat.getMessageBubble(0).getToolCalls();

    expect(call.isExpanded()).toBe(true);
    expect(call.getResultText()).toBe('Deleted');
  });
});
