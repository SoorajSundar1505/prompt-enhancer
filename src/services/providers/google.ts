import type { ForwardInput, ForwardResult, ProviderHandler } from './types.js';

const DEFAULT_MODEL = process.env.GOOGLE_CHAT_MODEL ?? 'gemini-2.0-flash';

export const googleProvider: ProviderHandler = {
  config: {
    id: 'google',
    label: 'Gemini (Google)',
    supportsAutoForward: true,
    defaultModel: DEFAULT_MODEL,
    envKey: 'GOOGLE_API_KEY',
  },

  async forward(input: ForwardInput): Promise<ForwardResult> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY is missing. Required for Gemini auto-forward.');
    }

    const model = input.model ?? DEFAULT_MODEL;
    const url = `https://generativeai.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: input.prompt }] }],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Google Gemini API error (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const chatResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!chatResponse) {
      throw new Error('Google Gemini returned an empty response.');
    }

    return {
      provider: 'google',
      model,
      chatResponse,
      forwarded: true,
    };
  },
};
