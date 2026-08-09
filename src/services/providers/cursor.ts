import type { ForwardInput, ForwardResult, ProviderHandler } from './types.js';

export const cursorProvider: ProviderHandler = {
  config: {
    id: 'cursor',
    label: 'Cursor',
    supportsAutoForward: false,
    defaultModel: 'cursor-default',
    envKey: null,
  },

  async forward(input: ForwardInput): Promise<ForwardResult> {
    // Cursor has no public chat API. The client (extension/hook) injects
    // the enhanced prompt into Cursor's chat input before submission.
    return {
      provider: 'cursor',
      model: input.model ?? 'cursor-default',
      chatResponse: null,
      forwarded: false,
    };
  },
};
