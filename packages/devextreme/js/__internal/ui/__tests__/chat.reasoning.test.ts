import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import { loadMessages, locale } from '@js/common/core/localization';
import $ from '@js/core/renderer';
import ArrayStore from '@js/data/array_store';
import DataSource from '@js/data/data_source';
import type { Message, Properties, TextMessage } from '@js/ui/chat';
import Chat from '@js/ui/chat';
import { CHAT_MESSAGEBUBBLE_CONTENT_CLASS } from '@ts/ui/chat/messagebubble';
import { CHAT_REASONING_CLASSES } from '@ts/ui/chat/reasoning_view/reasoning_view';
import { CHAT_TOOL_CALL_CLASSES } from '@ts/ui/chat/tool_call_view/tool_call_view';

import { ChatModel } from './__mock__/model/chat/chat';
import type { MessageBubbleModel } from './__mock__/model/chat/message_bubble';
import type { ReasoningModel } from './__mock__/model/chat/reasoning';

const MESSAGE_ID = 1;
const INSERTED_MESSAGE_ID = 2;
const FIRST_STEP = '**First step**\n\nCompare the options.';
const SECOND_STEP = '**Second step**\n\nChoose the best one.';

type MessageData = Partial<TextMessage>;

interface StoreChat {
  chat: ChatModel;
  bubble: () => MessageBubbleModel;
  reasoning: () => ReasoningModel | null;
  insert: (data: MessageData) => void;
  update: (data: MessageData, key?: number) => void;
}

const chats: Chat[] = [];

const createChat = (message: MessageData = {}, options: Partial<Properties> = {}): StoreChat => {
  const element = $('<div>').appendTo(document.body).get<HTMLElement>(0);
  const store = new ArrayStore({
    key: 'id',
    data: [{
      id: MESSAGE_ID, author: { id: 'assistant' }, text: '', ...message,
    }],
  });
  const dataSource = new DataSource({ store, paginate: false, pushAggregationTimeout: 0 });

  chats.push(new Chat(element, {
    user: { id: 'user' }, dataSource, reloadOnChange: false, ...options,
  }));
  jest.runAllTimers();

  const chat = new ChatModel(element);

  return {
    chat,
    bubble: () => chat.getMessageBubble(0),
    reasoning: () => chat.getMessageBubble(0).getReasoning(),
    insert: (data) => {
      store.push([{
        type: 'insert',
        data: {
          id: INSERTED_MESSAGE_ID, author: { id: 'assistant' }, text: '', ...data,
        },
      }]);
      jest.runAllTimers();
    },
    update: (data, key = MESSAGE_ID) => {
      store.push([{ type: 'update', key, data }]);
      jest.runAllTimers();
    },
  };
};

describe('Chat reasoning', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    chats.splice(0).forEach((instance) => instance.dispose());
    document.body.innerHTML = '';
    locale('en');
    jest.useRealTimers();
  });

  describe('visibility', () => {
    it('should not render the panel for a message without reasoning', () => {
      const { bubble } = createChat({ text: 'Answer' });

      expect(bubble().getReasoning()).toBeNull();
      expect(bubble().getChildClassNames()).toEqual([CHAT_MESSAGEBUBBLE_CONTENT_CLASS]);
    });

    it('should render the active panel before the first reasoning text arrives', () => {
      const { reasoning } = createChat({ reasoning: {} });

      expect(reasoning()?.getTitle()).toBe('Thinking...');
      expect(reasoning()?.isActive()).toBe(true);
      expect(reasoning()?.getToggle().disabled).toBe(true);
    });

    it('should remove the panel when the answer starts and the model returned no reasoning', () => {
      const { reasoning, update } = createChat({ reasoning: {} });

      expect(reasoning()).not.toBeNull();

      update({ text: 'Answer' });

      expect(reasoning()).toBeNull();
    });

    it('should remove the panel when the message is deleted', () => {
      const { reasoning, update } = createChat({ text: 'Answer', reasoning: { text: FIRST_STEP } });

      expect(reasoning()).not.toBeNull();

      update({ isDeleted: true });

      expect(reasoning()).toBeNull();
    });

    it('should not render the panel for an image message', () => {
      const { bubble } = createChat({ type: 'image', src: 'image.png', reasoning: { text: FIRST_STEP } } as never);

      expect(bubble().isImage()).toBe(true);
      expect(bubble().getReasoning()).toBeNull();
    });

    it.each([
      { initial: { toolCalls: [{ name: 'getWeather' }], reasoning: {} }, update: {} },
      { initial: { reasoning: {} }, update: { toolCalls: [{ name: 'getWeather' }] } },
      { initial: { toolCalls: [{ name: 'getWeather' }] }, update: { reasoning: {} } },
    ])('should place the panel before tool calls and the answer: $initial, then $update', ({ initial, update: data }) => {
      const { bubble, update } = createChat(initial);

      update(data);

      expect(bubble().getChildClassNames()).toEqual([
        CHAT_REASONING_CLASSES.view,
        CHAT_TOOL_CALL_CLASSES.view,
        CHAT_MESSAGEBUBBLE_CONTENT_CLASS,
      ]);
    });
  });

  describe('title', () => {
    it('should show how long the model was reasoning when the answer starts', () => {
      const { reasoning, update } = createChat({ reasoning: {} });

      jest.advanceTimersByTime(4000);
      update({ reasoning: { text: FIRST_STEP } });
      jest.advanceTimersByTime(5000);
      update({ text: 'Answer' });

      expect(reasoning()?.getTitle()).toBe('Thought for 9 sec');
      expect(reasoning()?.isActive()).toBe(false);
    });

    it('should not change the measured duration while the answer grows', () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });

      jest.advanceTimersByTime(3000);
      update({ text: 'Answer' });
      jest.advanceTimersByTime(8000);
      update({ text: 'Answer is longer' });

      expect(reasoning()?.getTitle()).toBe('Thought for 3 sec');
    });

    it('should not change the measured duration when the chat is enabled after the answer', () => {
      const { chat, reasoning, update } = createChat(
        { reasoning: { text: FIRST_STEP } },
        { disabled: true },
      );

      jest.advanceTimersByTime(3000);
      update({ text: 'Answer' });
      jest.advanceTimersByTime(8000);
      chat.getInstance().option('disabled', false);

      expect(reasoning()?.getToggle().disabled).toBe(false);
      expect(reasoning()?.getTitle()).toBe('Thought for 3 sec');
    });

    it('should show at least one second', () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });

      update({ text: 'Answer' });

      expect(reasoning()?.getTitle()).toBe('Thought for 1 sec');
    });

    it('should use the duration from the message', () => {
      const { reasoning } = createChat({ text: 'Answer', reasoning: { text: FIRST_STEP, duration: 42 } });

      expect(reasoning()?.getTitle()).toBe('Thought for 42 sec');
    });

    it('should not show a duration for a loaded message without it', () => {
      const { reasoning } = createChat({ text: 'Answer', reasoning: { text: FIRST_STEP } });

      expect(reasoning()?.getTitle()).toBe('Reasoning');
    });

    it('should stop when reasoning is completed without an answer', () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });

      jest.advanceTimersByTime(2000);
      update({ reasoning: { text: FIRST_STEP, isCompleted: true } });

      expect(reasoning()?.getTitle()).toBe('Thought for 2 sec');
      expect(reasoning()?.isActive()).toBe(false);
    });

    it('should stop and keep the text when only isCompleted is updated', () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });

      jest.advanceTimersByTime(2000);
      update({ reasoning: { isCompleted: true } });

      expect(reasoning()?.getTitle()).toBe('Thought for 2 sec');
      expect(reasoning()?.isActive()).toBe(false);
      expect(reasoning()?.getSteps()).toEqual([{ title: 'First step', text: 'Compare the options.' }]);
    });

    it('should be localized', () => {
      loadMessages({ xx: { 'dxChat-reasoningActiveTitle': 'aa', 'dxChat-reasoningDurationTitle': 'bb {0}' } });
      locale('xx');

      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });

      expect(reasoning()?.getTitle()).toBe('aa');

      update({ text: 'Answer' });

      expect(reasoning()?.getTitle()).toBe('bb 1');
    });
  });

  describe('steps', () => {
    it.each([
      {
        name: 'paragraphs with titles',
        text: `${FIRST_STEP}\n\nOne more paragraph.\n\n${SECOND_STEP}`,
        steps: [
          { title: 'First step', text: 'Compare the options.\n\nOne more paragraph.' },
          { title: 'Second step', text: 'Choose the best one.' },
        ],
      },
      {
        name: 'a title glued to the previous step',
        text: `${FIRST_STEP}${SECOND_STEP}`,
        steps: [
          { title: 'First step', text: 'Compare the options.' },
          { title: 'Second step', text: 'Choose the best one.' },
        ],
      },
      {
        name: 'text before the first title',
        text: `Lead-in.\n\n${FIRST_STEP}`,
        steps: [
          { title: '', text: 'Lead-in.' },
          { title: 'First step', text: 'Compare the options.' },
        ],
      },
      {
        name: 'text without titles',
        text: 'Compare **all** options.',
        steps: [{ title: '', text: 'Compare **all** options.' }],
      },
    ])('should split the text into steps: $name', ({ text, steps }) => {
      const { reasoning } = createChat({ reasoning: { text } });

      expect(reasoning()?.getSteps()).toEqual(steps);
    });

    it('should render markup from the model as text', () => {
      const { reasoning } = createChat({ reasoning: { text: '<img src="x">' } });

      expect(reasoning()?.getSteps()).toEqual([{ title: '', text: '<img src="x">' }]);
      expect(reasoning()?.getStepsElement().querySelector('img')).toBeNull();
    });
  });

  describe('streaming', () => {
    it('should keep the opened panel, its nodes and focus while reasoning and the answer grow', () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });
      const element = reasoning()?.getElement();
      const toggle = reasoning()?.getToggle();
      const [firstStep] = reasoning()?.getStepElements() ?? [];

      reasoning()?.toggle();
      toggle?.focus();
      update({ reasoning: { text: `${FIRST_STEP}\n\n${SECOND_STEP}` } });
      update({ text: 'Answer' });
      update({ text: 'Answer is longer' });

      expect(reasoning()?.getSteps()).toHaveLength(2);
      expect(reasoning()?.getElement()).toBe(element);
      expect(reasoning()?.getStepElements()[0]).toBe(firstStep);
      expect(reasoning()?.isExpanded()).toBe(true);
      expect(document.activeElement).toBe(toggle);
    });

    it('should not touch the title while only the reasoning text grows', async () => {
      const { reasoning, update } = createChat({ reasoning: { text: FIRST_STEP } });
      const changedNodes: Node[] = [];
      const observer = new MutationObserver((records) => {
        changedNodes.push(...records.map(({ target }) => target));
      });

      observer.observe(
        reasoning()?.getElement() as HTMLElement,
        { childList: true, subtree: true, characterData: true },
      );
      update({ reasoning: { text: `${FIRST_STEP} Then decide.` } });
      await Promise.resolve();
      observer.disconnect();

      expect(changedNodes).toEqual([
        reasoning()?.getStepElements()[0].querySelector(`.${CHAT_REASONING_CLASSES.stepText}`),
      ]);
    });
  });

  describe('toggle', () => {
    it('should be collapsed initially and open by click', () => {
      const { reasoning } = createChat({ text: 'Answer', reasoning: { text: FIRST_STEP } });

      expect(reasoning()?.isExpanded()).toBe(false);
      expect(reasoning()?.getToggle().getAttribute('aria-expanded')).toBe('false');

      reasoning()?.toggle();

      expect(reasoning()?.isExpanded()).toBe(true);
      expect(reasoning()?.getToggle().getAttribute('aria-expanded')).toBe('true');
    });

    it('should be enabled only when there is a step to open', () => {
      const { reasoning, update } = createChat({ reasoning: { text: '\n' } });

      expect(reasoning()?.getToggle().disabled).toBe(true);

      update({ reasoning: { text: `\n${FIRST_STEP}` } });

      expect(reasoning()?.getSteps()).toEqual([{ title: 'First step', text: 'Compare the options.' }]);
      expect(reasoning()?.getToggle().disabled).toBe(false);
    });

    it('should reference the steps element that is not announced on every change', () => {
      const { reasoning } = createChat({ reasoning: { text: FIRST_STEP } });
      const steps = reasoning()?.getStepsElement();

      expect(steps?.id).toMatch(/^dx-/);
      expect(reasoning()?.getToggle().getAttribute('aria-controls')).toBe(steps?.id);
      expect(steps?.getAttribute('aria-live')).toBe('off');
    });

    it('should follow the disabled state of the chat', () => {
      const { chat, reasoning } = createChat(
        { text: 'Answer', reasoning: { text: FIRST_STEP } },
        { disabled: true },
      );

      expect(reasoning()?.getToggle().disabled).toBe(true);

      chat.getInstance().option('disabled', false);

      expect(reasoning()?.getToggle().disabled).toBe(false);
    });
  });

  describe('messageTemplate', () => {
    const messageTemplate = ({ message }: { message?: Message }, container: Element): void => {
      const { text, reasoning } = message as TextMessage;

      container.textContent = [text, reasoning?.text].filter(Boolean).join('|');
    };

    it('should not render the panel by default and should pass the updated reasoning', () => {
      const { bubble, update } = createChat(
        { text: 'Answer', reasoning: { text: 'Old' } },
        { messageTemplate: messageTemplate as never },
      );

      expect(bubble().getText()).toBe('Answer|Old');

      update({ reasoning: { text: 'New' } });

      expect(bubble().getText()).toBe('Answer|New');
      expect(bubble().getReasoning()).toBeNull();

      update({ text: 'Answer is longer' });

      expect(bubble().getText()).toBe('Answer is longer|New');
    });

    it('should pass reasoning that arrives after the message is inserted through the store', () => {
      const { chat, insert, update } = createChat(
        { text: 'Question' },
        { messageTemplate: messageTemplate as never },
      );

      insert({ text: 'Answer' });

      expect(chat.getMessageBubble(1).getText()).toBe('Answer');

      update({ reasoning: { text: 'New' } }, INSERTED_MESSAGE_ID);

      expect(chat.getMessageBubble(1).getText()).toBe('Answer|New');
    });

    it('should render the panel when reasoningOptions.showInMessageTemplate is enabled', () => {
      const { chat, bubble } = createChat(
        { text: 'Answer', reasoning: { text: FIRST_STEP } },
        { messageTemplate: messageTemplate as never },
      );

      expect(bubble().getReasoning()).toBeNull();

      chat.getInstance().option('reasoningOptions.showInMessageTemplate', true);

      expect(bubble().getReasoning()?.getSteps()).toEqual([{ title: 'First step', text: 'Compare the options.' }]);
    });
  });
});
