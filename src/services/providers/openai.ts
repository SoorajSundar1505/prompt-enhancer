import { createOpenAIClient } from '../../config/openai.js';
import type { ForwardInput, ForwardResult, ProviderHandler } from './types.js';

const DEFAULT_MODEL = process.env.OPENAI_CHAT_MODEL ?? 'gpt-4o-mini';

export const openaiProvider: ProviderHandler = {
  config: {
    id: 'openai',
    label: 'ChatGPT (OpenAI)',
    supportsAutoForward: true,
    defaultModel: DEFAULT_MODEL,
    envKey: 'OPENAI_API_KEY',
  },

  async forward(input: ForwardInput): Promise<ForwardResult> {
    const client = createOpenAIClient(input.openaiApiKey);
    const model = input.model ?? DEFAULT_MODEL;

    const response = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: input.prompt }],
    });

    const chatResponse = response.choices[0]?.message?.content;
    if (!chatResponse) {
      throw new Error('OpenAI returned an empty response.');
    }

    return {
      provider: 'openai',
      model,
      chatResponse,
      forwarded: true,
    };
  },
};
