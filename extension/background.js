const DEFAULT_API_URL = 'https://prompt-enhancer-production-7cbc.up.railway.app';
const DEFAULT_PIPELINE_MODE = 'single';

async function getSettings() {
  const [sync, local] = await Promise.all([
    chrome.storage.sync.get({
      apiUrl: DEFAULT_API_URL,
      pipelineMode: DEFAULT_PIPELINE_MODE,
    }),
    chrome.storage.local.get({ openaiApiKey: '' }),
  ]);

  return {
    apiUrl: (sync.apiUrl || DEFAULT_API_URL).replace(/\/$/, ''),
    pipelineMode: sync.pipelineMode === 'multi' ? 'multi' : 'single',
    openaiApiKey: (local.openaiApiKey || '').trim(),
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'ENHANCE_PROMPT') {
    return false;
  }

  (async () => {
    try {
      const { apiUrl, pipelineMode, openaiApiKey } = await getSettings();

      if (!openaiApiKey) {
        throw new Error('Add your OpenAI API key in the Prompt Enhancer popup.');
      }

      const response = await fetch(`${apiUrl}/api/enhance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-openai-api-key': openaiApiKey,
        },
        body: JSON.stringify({
          prompt: message.prompt,
          mode: pipelineMode,
          isFollowUp: Boolean(message.isFollowUp),
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error ?? `API error (${response.status})`);
      }

      const data = await response.json();
      sendResponse({ ok: true, finalPrompt: data.finalPrompt, mode: data.mode });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  })();

  return true;
});
