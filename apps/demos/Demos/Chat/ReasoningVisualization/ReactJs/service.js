import { AzureOpenAI } from 'openai';

const AzureOpenAIConfig = {
  dangerouslyAllowBrowser: true,
  deployment: 'demo-mini',
  apiVersion: '2025-04-01-preview',
  endpoint: 'https://public-api.devexpress.com/demo-openai',
  apiKey: 'DEMO',
};
const SYSTEM_PROMPT = `
Answer in a few short sentences or a short list.
Use simple Markdown without LaTeX, formulas, or tables.
`;
const chatService = new AzureOpenAI(AzureOpenAIConfig);
export async function getAIResponseStream(input, { onReasoningDelta, onTextDelta, signal }) {
  const params = {
    input,
    instructions: SYSTEM_PROMPT,
    model: AzureOpenAIConfig.deployment,
    max_output_tokens: 3000,
    reasoning: { effort: 'medium', summary: 'auto' },
  };
  const stream = chatService.responses
    .stream(params, { signal, maxRetries: 0 })
    .on('response.reasoning_summary_text.delta', ({ delta }) => onReasoningDelta(delta))
    .on('response.reasoning_summary_part.done', () => onReasoningDelta('\n\n'))
    .on('response.output_text.delta', ({ delta }) => onTextDelta(delta));
  const response = await stream.finalResponse();
  if (!response.output_text) {
    throw new Error('The model did not return an answer. Try rephrasing your request.');
  }
}
