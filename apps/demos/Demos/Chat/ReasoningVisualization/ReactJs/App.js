import React, { useCallback, useMemo } from 'react';
import Chat, { ReasoningOptions } from 'devextreme-react/chat';
import Toolbar, { Item } from 'devextreme-react/toolbar';
import { loadMessages } from 'devextreme-react/common/core/localization';
import { user } from './data.js';
import Message from './Message.js';
import EmptyView from './EmptyView.js';
import { dataSource, useApi } from './useApi.js';

loadMessages({
  en: {
    'dxChat-emptyListMessage': 'Chat is Empty',
    'dxChat-emptyListPrompt': 'Click a tile below or ask a question that requires reasoning.',
    'dxChat-textareaPlaceholder': 'Ask AI Assistant...',
  },
});
export default function App() {
  const {
    alerts, isStreaming, sendMessage, stopStreaming, clearMessages,
  } = useApi();
  const onMessageEntered = useCallback(
    ({ message }) => {
      sendMessage(message);
    },
    [sendMessage],
  );
  const sendSuggestion = useCallback(
    (prompt) => {
      sendMessage({
        timestamp: new Date(),
        author: user,
        text: prompt,
      });
    },
    [sendMessage],
  );
  const messageRender = useCallback(({ message }) => <Message text={message.text} />, []);
  const emptyViewRender = useCallback(
    ({ texts }) => (
      <EmptyView
        texts={texts}
        onSuggestionClick={sendSuggestion}
      />
    ),
    [sendSuggestion],
  );
  const sendButtonOptions = useMemo(
    () =>
      isStreaming
        ? {
          action: 'custom',
          icon: 'stopfilled',
          onClick: stopStreaming,
        }
        : {
          action: 'send',
          icon: 'arrowright',
          onClick: () => {},
        },
    [isStreaming, stopStreaming],
  );
  const clearButtonOptions = useMemo(
    () => ({
      icon: 'clearhistory',
      stylingMode: 'text',
      hint: 'Clear chat',
      disabled: isStreaming,
      onClick: clearMessages,
    }),
    [isStreaming, clearMessages],
  );
  return (
    <div className="ai-chat-card">
      <Toolbar>
        <Item
          location="before"
          text="AI Assistant"
          cssClass="ai-chat-title"
        />
        <Item
          location="after"
          widget="dxButton"
          options={clearButtonOptions}
        />
      </Toolbar>
      <Chat
        dataSource={dataSource}
        reloadOnChange={false}
        showAvatar={false}
        showDayHeaders={false}
        user={user}
        height={710}
        onMessageEntered={onMessageEntered}
        alerts={alerts}
        messageRender={messageRender}
        emptyViewRender={emptyViewRender}
        sendButtonOptions={sendButtonOptions}
        speechToTextEnabled={true}
      >
        <ReasoningOptions showInMessageTemplate={true} />
      </Chat>
    </div>
  );
}
