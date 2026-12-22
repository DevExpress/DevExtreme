import { useCallback, useRef, useState } from 'react';
import type { ChatTypes } from 'devextreme-react/chat';
import { Guid } from 'devextreme-react/common';
import { CustomStore, DataSource } from 'devextreme-react/common/data';
import { ALERT_TIMEOUT, assistant } from './data.ts';
import { getAIResponseStream } from './service.ts';
import type { AIMessage } from './service.ts';

const store: ChatTypes.Message[] = [];
const history: AIMessage[] = [];

const customStore = new CustomStore({
  key: 'id',
  load: (): Promise<ChatTypes.Message[]> => new Promise((resolve) => {
    setTimeout(() => {
      resolve([...store]);
    }, 0);
  }),
  insert: (message: ChatTypes.Message): Promise<ChatTypes.Message> => new Promise((resolve) => {
    setTimeout(() => {
      store.push(message);
      resolve(message);
    });
  }),
});

export const dataSource = new DataSource({
  store: customStore,
  paginate: false,
});

const getErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Unknown error';
};

const insertMessage = (message: ChatTypes.TextMessage): string => {
  const id = new Guid().toString();

  dataSource.store().push([{ type: 'insert', data: { id, ...message } }]);

  return id;
};

const insertAssistantMessage = (): string => insertMessage({
  timestamp: new Date(),
  author: assistant,
  text: '',
  reasoning: {},
});

const updateMessage = (id: string, data: ChatTypes.TextMessage): void => {
  dataSource.store().push([{ type: 'update', key: id, data }]);
};

const removeMessage = (id: string): void => {
  dataSource.store().push([{ type: 'remove', key: id }]);
};

export const useApi = () => {
  const [alerts, setAlerts] = useState<ChatTypes.Alert[]>([]);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const alertError = useCallback((message: string): void => {
    setAlerts([{
      message,
    }]);

    setTimeout(() => {
      setAlerts([]);
    }, ALERT_TIMEOUT);
  }, []);

  const stopStreaming = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, []);

  const fetchAIResponse = useCallback(async (message: ChatTypes.TextMessage): Promise<void> => {
    const assistantId = insertAssistantMessage();
    let reasoning = '';
    let text = '';

    abortControllerRef.current = new AbortController();
    setTimeout(() => setIsStreaming(true), 0);

    const { signal } = abortControllerRef.current;

    history.push({ role: 'user', content: message.text ?? '' });

    try {
      await getAIResponseStream(history, {
        onReasoningDelta: (delta) => {
          reasoning += delta;
          updateMessage(assistantId, { reasoning: { text: reasoning } });
        },
        onTextDelta: (delta) => {
          text += delta;
          updateMessage(assistantId, { text });
        },
        signal,
      });

      history.push({ role: 'assistant', content: text });
    } catch (e: unknown) {
      history.pop();

      if (reasoning || text) {
        updateMessage(assistantId, { reasoning: { isCompleted: true } });
      } else {
        removeMessage(assistantId);
      }

      if (!signal.aborted) {
        alertError(getErrorMessage(e));
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }, [alertError]);

  const sendMessage = useCallback((message: ChatTypes.TextMessage): void => {
    insertMessage(message);

    if (!alerts.length) {
      fetchAIResponse(message);
    }
  }, [alerts.length, fetchAIResponse]);

  const clearMessages = useCallback((): void => {
    store.length = 0;
    history.length = 0;
    setAlerts([]);
    dataSource.reload();
  }, []);

  return {
    alerts,
    isStreaming,
    sendMessage,
    stopStreaming,
    clearMessages,
  };
};
