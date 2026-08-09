import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Create an OpenAI client for a request.
 * Prefers the user-provided key; falls back to server OPENAI_API_KEY for local/dev.
 */
export function createOpenAIClient(apiKey?: string): OpenAI {
  const key = apiKey?.trim() || process.env.OPENAI_API_KEY?.trim();

  if (!key) {
    throw new Error(
      'OpenAI API key is required. Provide it in the extension settings or set OPENAI_API_KEY on the server.'
    );
  }

  return new OpenAI({ apiKey: key });
}

/** Default client when a server-side OPENAI_API_KEY exists (optional for BYOK deployments). */
export const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;
