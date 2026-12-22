import { useCallback, useRef, useState } from 'react';
import { Guid } from 'devextreme-react/common';
import { CustomStore, DataSource } from 'devextreme-react/common/data';
import { ALERT_TIMEOUT, assistant } from './data.js';
import { getAIResponseStream } from './service.js';

const store = [];
const history = [];
const customStore = new CustomStore({
  key: 'id',
  load: () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve([...store]);
      }, 0);
    }),
  insert: (message) =>
    new Promise((resolve) => {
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
const getErrorMessage = (err) => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Unknown error';
};
const insertMessage = (message) => {
  const id = new Guid().toString();
  dataSource.store().push([{ type: 'insert', data: { id, ...message } }]);
  return id;
};
const insertAssistantMessage = () =>
  insertMessage({
    timestamp: new Date(),
    author: assistant,
    text: '',
    reasoning: {},
  });
const updateMessage = (id, data) => {
  dataSource.store().push([{ type: 'update', key: id, data }]);
};
const removeMessage = (id) => {
  dataSource.store().push([{ type: 'remove', key: id }]);
};
export const useApi = () => {
  const [alerts, setAlerts] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef(null);
  const alertError = useCallback((message) => {
    setAlerts([
      {
        message,
      },
    ]);
    setTimeout(() => {
      setAlerts([]);
    }, ALERT_TIMEOUT);
  }, []);
  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);
  const fetchAIResponse = useCallback(
    async (message) => {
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
      } catch (e) {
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
    },
    [alertError],
  );
  const sendMessage = useCallback(
    (message) => {
      insertMessage(message);
      if (!alerts.length) {
        fetchAIResponse(message);
      }
    },
    [alerts.length, fetchAIResponse],
  );
  const clearMessages = useCallback(() => {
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
