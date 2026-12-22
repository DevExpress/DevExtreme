import { Injectable, inject, signal } from '@angular/core';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import rehypeMinifyWhitespace from 'rehype-minify-whitespace';
import { type DxChatTypes } from 'devextreme-angular/ui/chat';
import { Guid } from 'devextreme-angular/common';
import { DataSource, CustomStore } from 'devextreme-angular/common/data';
import { AiService, type AIMessage } from './ai/ai.service';

const ALERT_TIMEOUT = 1000 * 60;

export const suggestionCards = [
  {
    title: 'Water Jugs',
    description: 'Measure 4 liters with a 3-liter jug and a 5-liter jug.',
    prompt: 'What is the fewest number of steps to measure exactly 4 liters with a 3-liter jug, a 5-liter jug and a tap?',
  },
  {
    title: 'Matching Colors',
    description: 'Draw two balls from a bag. Find the chance that their colors match.',
    prompt: 'A bag has 3 red and 5 blue balls. I draw two. How likely are they to match?',
  },
  {
    title: 'Lighter Coin',
    description: 'Find the lighter coin among nine in two weighings.',
    prompt: 'I have 9 identical coins, but one is lighter. How do I find it in two weighings on a balance scale?',
  },
];

@Injectable()
export class AppService {
  private readonly aiService = inject(AiService);

  readonly user: DxChatTypes.User = { id: 'user' };

  private readonly assistant: DxChatTypes.User = { id: 'assistant', name: 'AI Assistant' };

  private readonly store: DxChatTypes.Message[] = [];

  private readonly messages: AIMessage[] = [];

  private abortController: AbortController | null = null;

  private readonly alertsState = signal<DxChatTypes.Alert[]>([]);

  readonly alerts = this.alertsState.asReadonly();

  private readonly isStreamingState = signal(false);

  readonly isStreaming = this.isStreamingState.asReadonly();

  private readonly customStore = new CustomStore({
    key: 'id',
    load: () => new Promise((resolve) => {
      setTimeout(() => {
        resolve([...this.store]);
      }, 0);
    }),
    insert: (message) => new Promise((resolve) => {
      setTimeout(() => {
        this.store.push(message);
        resolve(message);
      });
    }),
  });

  readonly dataSource = new DataSource({
    store: this.customStore,
    paginate: false,
  });

  getDictionary() {
    return {
      en: {
        'dxChat-emptyListMessage': 'Chat is Empty',
        'dxChat-emptyListPrompt': 'Click a tile below or ask a question that requires reasoning.',
        'dxChat-textareaPlaceholder': 'Ask AI Assistant...',
      },
    };
  }

  private insertMessage(message: DxChatTypes.TextMessage): string {
    const id = new Guid().toString();

    this.dataSource.store().push([{ type: 'insert', data: { id, ...message } }]);

    return id;
  }

  private insertAssistantMessage(): string {
    return this.insertMessage({
      timestamp: new Date(),
      author: this.assistant,
      text: '',
      reasoning: {},
    });
  }

  private updateMessage(id: string, data: DxChatTypes.TextMessage): void {
    this.dataSource.store().push([{ type: 'update', key: id, data }]);
  }

  private removeMessage(id: string): void {
    this.dataSource.store().push([{ type: 'remove', key: id }]);
  }

  private getErrorMessage(err: unknown): string {
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    return 'Unknown error';
  }

  private alertError(message: string): void {
    this.alertsState.set([{ message }]);

    setTimeout(() => {
      this.alertsState.set([]);
    }, ALERT_TIMEOUT);
  }

  stopStreaming(): void {
    this.abortController?.abort();
  }

  private async fetchAIResponse(message: DxChatTypes.TextMessage): Promise<void> {
    const assistantId = this.insertAssistantMessage();
    let reasoning = '';
    let text = '';

    this.abortController = new AbortController();
    setTimeout(() => this.isStreamingState.set(true), 0);

    const { signal: abortSignal } = this.abortController;

    this.messages.push({ role: 'user', content: message.text ?? '' });

    try {
      await this.aiService.getAIResponseStream(this.messages, {
        onReasoningDelta: (delta) => {
          reasoning += delta;
          this.updateMessage(assistantId, { reasoning: { text: reasoning } });
        },
        onTextDelta: (delta) => {
          text += delta;
          this.updateMessage(assistantId, { text });
        },
        signal: abortSignal,
      });

      this.messages.push({ role: 'assistant', content: text });
    } catch (e: unknown) {
      this.messages.pop();

      if (reasoning || text) {
        this.updateMessage(assistantId, { reasoning: { isCompleted: true } });
      } else {
        this.removeMessage(assistantId);
      }

      if (!abortSignal.aborted) {
        this.alertError(this.getErrorMessage(e));
      }
    } finally {
      this.abortController = null;
      this.isStreamingState.set(false);
    }
  }

  clearMessages(): void {
    this.store.length = 0;
    this.messages.length = 0;
    this.alertsState.set([]);
    this.dataSource.reload();
  }

  sendMessage(message: DxChatTypes.TextMessage): void {
    this.insertMessage(message);

    if (!this.alerts().length) {
      this.fetchAIResponse(message);
    }
  }

  convertToHtml(value: string): string {
    return unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeMinifyWhitespace)
      .use(rehypeStringify)
      .processSync(value)
      .toString();
  }
}
