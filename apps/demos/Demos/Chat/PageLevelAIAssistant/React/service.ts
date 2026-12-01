import { AzureOpenAI } from 'openai';
import notify from 'devextreme/ui/notify';
import { AIIntegration, type RequestParams, type Response } from 'devextreme-react/common/ai-integration';
import { AI_SERVICE_CONFIG, ChatCommandError } from './data.ts';
import type { AIMessage } from './data.ts';

const aiService = new AzureOpenAI(AI_SERVICE_CONFIG);

async function getAIResponse(messages: AIMessage[], signal: AbortSignal): Promise<string> {
  const response = await aiService.chat.completions.create(
    {
      messages,
      model: AI_SERVICE_CONFIG.deployment,
      max_completion_tokens: 1000,
      reasoning_effort: 'none' as const,
    },
    { signal },
  );

  return response.choices[0].message?.content ?? '';
}

async function getAIResponseRecursive(messages: AIMessage[], signal: AbortSignal): Promise<string> {
  try {
    return await getAIResponse(messages, signal);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('Connection error')) {
      throw error;
    }

    notify({
      message: 'Our demo AI service reached a temporary request limit. Retrying in 30 seconds.',
      width: 'auto',
      type: 'error',
      displayTime: 5000,
    });

    await new Promise((resolve) => setTimeout(resolve, 30000));
    return getAIResponseRecursive(messages, signal);
  }
}

export const aiIntegration = new AIIntegration({
  sendRequest({ prompt, data }: RequestParams): Response {
    const isValidRequest = JSON.stringify(prompt.user).length < 20000;
    if (!isValidRequest) {
      return {
        promise: Promise.reject(new ChatCommandError('❌ This message is too long for me to process. Please shorten it and try again.')),
        abort: () => {},
      };
    }

    const controller = new AbortController();
    const signal = controller.signal;
    const isSmartPasteRequest = Array.isArray(data?.fields);
    const system = isSmartPasteRequest
      ? `${prompt.system ?? ''} IMPORTANT: reply on a SINGLE line with no line breaks of any kind - use ';;;' as the only separator between fields.`
      : prompt.system ?? '';

    const messages: AIMessage[] = [
      { role: 'system', content: system },
      { role: 'user', content: prompt.user ?? '' },
    ];

    return {
      promise: getAIResponseRecursive(messages, signal),
      abort: () => {
        controller.abort();
      },
    };
  },
});
