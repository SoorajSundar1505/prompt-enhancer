import { anthropicProvider } from './anthropic.js';
import { cursorProvider } from './cursor.js';
import { googleProvider } from './google.js';
import { openaiProvider } from './openai.js';
import type { ChatProvider, ForwardInput, ForwardResult, ProviderConfig } from './types.js';

export type { ChatProvider, ForwardInput, ForwardResult, ProviderConfig };
export { CHAT_PROVIDERS } from './types.js';

const providers: Record<ChatProvider, typeof openaiProvider> = {
  openai: openaiProvider,
  anthropic: anthropicProvider,
  google: googleProvider,
  cursor: cursorProvider,
};

export function isChatProvider(value: string): value is ChatProvider {
  return value in providers;
}

export function listProviders(): ProviderConfig[] {
  return Object.values(providers).map((p) => p.config);
}

export async function forwardToProvider(
  provider: ChatProvider,
  input: ForwardInput
): Promise<ForwardResult> {
  return providers[provider].forward(input);
}
