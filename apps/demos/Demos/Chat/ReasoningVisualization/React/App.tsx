import React, { useCallback, useMemo } from 'react';
import Chat, { ReasoningOptions } from 'devextreme-react/chat';
import type { ChatTypes } from 'devextreme-react/chat';
import Toolbar, { Item } from 'devextreme-react/toolbar';
import type { ButtonTypes } from 'devextreme-react/button';
import { loadMessages } from 'devextreme-react/common/core/localization';
import { user } from './data.ts';
import Message from './Message.tsx';
import EmptyView from './EmptyView.tsx';
import { dataSource, useApi } from './useApi.ts';

loadMessages({
  en: {
    'dxChat-emptyListMessage': 'Chat is Empty',
    'dxChat-emptyListPrompt': 'Click a tile below or ask a question that requires reasoning.',
    'dxChat-textareaPlaceholder': 'Ask AI Assistant...',
  },
});

export default function App() {
  const {
    alerts,
    isStreaming,
    sendMessage,
    stopStreaming,
    clearMessages,
  } = useApi();

  const onMessageEntered = useCallback(({ message }: ChatTypes.MessageEnteredEvent): void => {
    sendMessage(message);
  }, [sendMessage]);

  const sendSuggestion = useCallback((prompt: string): void => {
    sendMessage({
      timestamp: new Date(),
      author: user,
      text: prompt,
    });
  }, [sendMessage]);

  const messageRender = useCallback(({ message }: { message: ChatTypes.Message }) => <Message text={message.text} />, []);

  const emptyViewRender = useCallback(({ texts }: ChatTypes.EmptyViewTemplateData) => (
    <EmptyView texts={texts} onSuggestionClick={sendSuggestion} />
  ), [sendSuggestion]);

  const sendButtonOptions = useMemo<ChatTypes.SendButtonProperties>(() => (isStreaming ? {
    action: 'custom',
    icon: 'stopfilled',
    onClick: stopStreaming,
  } : {
    action: 'send',
    icon: 'arrowright',
    onClick: () => {},
  }), [isStreaming, stopStreaming]);

  const clearButtonOptions = useMemo((): ButtonTypes.Properties => ({
    icon: 'clearhistory',
    stylingMode: 'text',
    hint: 'Clear chat',
    disabled: isStreaming,
    onClick: clearMessages,
  }), [isStreaming, clearMessages]);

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
