import type { ForwardInput, ForwardResult, ProviderHandler } from './types.js';

const DEFAULT_MODEL = process.env.ANTHROPIC_CHAT_MODEL ?? 'claude-3-5-haiku-latest';
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

export const anthropicProvider: ProviderHandler = {
  config: {
    id: 'anthropic',
    label: 'Claude (Anthropic)',
    supportsAutoForward: true,
    defaultModel: DEFAULT_MODEL,
    envKey: 'ANTHROPIC_API_KEY',
  },

  async forward(input: ForwardInput): Promise<ForwardResult> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is missing. Required for Claude auto-forward.');
    }

    const model = input.model ?? DEFAULT_MODEL;

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        messages: [{ role: 'user', content: input.prompt }],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Anthropic API error (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    const chatResponse = data.content?.find((block) => block.type === 'text')?.text;
    if (!chatResponse) {
      throw new Error('Anthropic returned an empty response.');
    }

    return {
      provider: 'anthropic',
      model,
      chatResponse,
      forwarded: true,
    };
  },
};
