export const CHAT_PROVIDERS = ['openai', 'anthropic', 'google', 'cursor'] as const;

export type ChatProvider = (typeof CHAT_PROVIDERS)[number];

export interface ForwardInput {
  prompt: string;
  model?: string;
  openaiApiKey?: string;
}

export interface ForwardResult {
  provider: ChatProvider;
  model: string;
  chatResponse: string | null;
  forwarded: boolean;
}

export interface ProviderConfig {
  id: ChatProvider;
  label: string;
  supportsAutoForward: boolean;
  defaultModel: string;
  envKey: string | null;
}

export interface ProviderHandler {
  config: ProviderConfig;
  forward(input: ForwardInput): Promise<ForwardResult>;
}
