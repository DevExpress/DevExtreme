<template>
  <div class="chat-container">
    <div class="ai-chat-card">
      <DxToolbar>
        <DxItem
          location="before"
          text="AI Assistant"
          css-class="ai-chat-title"
        />
        <DxItem
          location="after"
          widget="dxButton"
          :options="clearButtonOptions"
        />
      </DxToolbar>
      <DxChat
        :height="710"
        :data-source="dataSource"
        :reload-on-change="false"
        :show-avatar="false"
        :show-day-headers="false"
        :user="user"
        :speech-to-text-enabled="true"
        :alerts="alerts"
        :send-button-options="sendButtonOptions"
        message-template="message"
        empty-view-template="emptyView"
        @message-entered="onMessageEntered($event)"
      >
        <DxReasoningOptions
          :show-in-message-template="true"
        />

        <template #message="{ data }">
          <div
            v-html="convertToHtml(data.message.text)"
            class="chat-messagebubble-text"
          />
        </template>

        <template #emptyView="{ data }">
          <div>
            <div class="dx-chat-messagelist-empty-message">{{ data.texts.message }}</div>
            <div class="dx-chat-messagelist-empty-prompt">{{ data.texts.prompt }}</div>
            <div class="chat-suggestion-cards">
              <button
                v-for="card in suggestionCards"
                :key="card.title"
                type="button"
                class="chat-suggestion-card"
                @click="sendSuggestion(card.prompt)"
              >
                <div class="chat-suggestion-card-title">{{ card.title }}</div>
                <div class="chat-suggestion-card-description">{{ card.description }}</div>
              </button>
            </div>
          </div>
        </template>
      </DxChat>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeMount } from 'vue';
import DxChat, { DxReasoningOptions, type DxChatTypes } from 'devextreme-vue/chat';
import { type DxButtonTypes } from 'devextreme-vue/button';
import DxToolbar, { DxItem } from 'devextreme-vue/toolbar';
import { Guid } from 'devextreme-vue/common';
import { loadMessages } from 'devextreme-vue/common/core/localization';
import {
  dictionary,
  user,
  assistant,
  dataSource,
  clearStore,
  convertToHtml,
  ALERT_TIMEOUT,
  suggestionCards,
} from './data.ts';
import { getAIResponseStream } from './service.ts';
import type { AIMessage } from './service.ts';

const alerts = ref<DxChatTypes.Alert[]>([]);
const isStreaming = ref(false);
const messages: AIMessage[] = [];
let abortController: AbortController | null = null;

onBeforeMount(() => {
  loadMessages(dictionary);
});

const sendButtonOptions = computed<DxChatTypes.SendButtonProperties>(() => (
  isStreaming.value
    ? { action: 'custom', icon: 'stopfilled', onClick: stopStreaming }
    : { action: 'send', icon: 'arrowright', onClick: () => {} }
));

const clearButtonOptions = computed<DxButtonTypes.Properties>(() => ({
  icon: 'clearhistory',
  stylingMode: 'text',
  hint: 'Clear chat',
  disabled: isStreaming.value,
  onClick: onClearButtonClick,
}));

function onClearButtonClick(): void {
  messages.length = 0;
  alerts.value = [];
  clearStore();
}

function insertMessage(message: DxChatTypes.TextMessage): string {
  const id = new Guid().toString();

  dataSource.store().push([{ type: 'insert', data: { id, ...message } }]);

  return id;
}

function insertAssistantMessage(): string {
  return insertMessage({
    timestamp: new Date(),
    author: assistant,
    text: '',
    reasoning: {},
  });
}

function updateMessage(id: string, data: DxChatTypes.TextMessage): void {
  dataSource.store().push([{ type: 'update', key: id, data }]);
}

function removeMessage(id: string): void {
  dataSource.store().push([{ type: 'remove', key: id }]);
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Unknown error';
}

function alertError(message: string): void {
  alerts.value = [{ message }];

  setTimeout(() => {
    alerts.value = [];
  }, ALERT_TIMEOUT);
}

function stopStreaming(): void {
  abortController?.abort();
}

async function fetchAIResponse(message: DxChatTypes.TextMessage): Promise<void> {
  const assistantId = insertAssistantMessage();
  let reasoning = '';
  let text = '';

  abortController = new AbortController();
  setTimeout(() => { isStreaming.value = true; }, 0);

  const { signal } = abortController;

  messages.push({ role: 'user', content: message.text ?? '' });

  try {
    await getAIResponseStream(messages, {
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

    messages.push({ role: 'assistant', content: text });
  } catch (e: unknown) {
    messages.pop();

    if (reasoning || text) {
      updateMessage(assistantId, { reasoning: { isCompleted: true } });
    } else {
      removeMessage(assistantId);
    }

    if (!signal.aborted) {
      alertError(getErrorMessage(e));
    }
  } finally {
    abortController = null;
    isStreaming.value = false;
  }
}

function sendMessage(message: DxChatTypes.TextMessage): void {
  insertMessage(message);

  if (!alerts.value.length) {
    fetchAIResponse(message);
  }
}

function onMessageEntered({ message }: DxChatTypes.MessageEnteredEvent): void {
  sendMessage(message);
}

function sendSuggestion(prompt: string): void {
  sendMessage({
    timestamp: new Date(),
    author: user,
    text: prompt,
  });
}
</script>

<style>
.chat-container {
  width: 100%;
  display: flex;
  justify-content: center;
}

.ai-chat-card {
  position: relative;
  width: 100%;
  max-width: 900px;
}

.ai-chat-card > .dx-toolbar {
  position: absolute;
  height: var(--dxds-spacing-480, 48px);
  padding-inline: var(--dxds-spacing-240, 24px);
  border-bottom: var(--dx-border-width) solid var(--dx-color-border);
  background-color: transparent;
}

.ai-chat-card > .dx-toolbar .dx-toolbar-items-container {
  height: 100%;
}

.ai-chat-title .dx-toolbar-item-content {
  font-size: var(--dxds-font-size-title-md, 20px);
  font-weight: var(--dxds-font-weight-title-default, 600);
}

.ai-chat-card > .dx-chat {
  padding-top: var(--dxds-spacing-480, 48px);
}

.dx-chat-messagelist-empty-image {
  display: none;
}

.dx-chat-messagelist-empty-message {
  font-size: var(--dx-font-size-heading-5);
}

.dx-chat-messagebubble-content:has(.chat-messagebubble-text:empty) {
  display: none;
}

.chat-messagebubble-text > :first-child {
  margin-top: 0;
}

.chat-messagebubble-text > :last-child {
  margin-bottom: 0;
}

.chat-messagebubble-text pre {
  white-space: pre-wrap;
  overflow-wrap: break-word;
}

.dx-chat-messagebubble-content h1,
.dx-chat-messagebubble-content h2,
.dx-chat-messagebubble-content h3,
.dx-chat-messagebubble-content h4,
.dx-chat-messagebubble-content h5,
.dx-chat-messagebubble-content h6 {
  font-size: revert;
  font-weight: revert;
}

.chat-suggestion-cards {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  width: 100%;
}

.chat-suggestion-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  flex: 0 1 230px;
  width: 230px;
  max-width: 230px;
  padding: 16px;
  border: var(--dx-border-width) solid var(--dx-color-border);
  border-radius: calc(var(--dx-border-radius) * 3);
  background: color-mix(in srgb, var(--dx-color-text) 4%, var(--dx-component-color-bg));
  color: var(--dx-color-text);
  font-family: inherit;
  text-align: start;
  cursor: pointer;
  transition: 0.2s ease;
}

.chat-suggestion-card:hover {
  background: color-mix(in srgb, var(--dx-color-text) 10%, var(--dx-component-color-bg));
  box-shadow: var(--dxds-box-shadow-md, 0 4px 12px 0 rgba(0, 0, 0, 0.04), 0 4px 24px 0 rgba(0, 0, 0, 0.02));
}

.chat-suggestion-card-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
}

.chat-suggestion-card-description {
  color: color-mix(in srgb, var(--dx-color-text) 70%, var(--dx-component-color-bg));
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
}
</style>
