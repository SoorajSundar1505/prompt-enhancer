const DEFAULT_API_URL = 'http://localhost:3000';
const DEFAULT_PIPELINE_MODE = 'single';

async function getSettings() {
  const { apiUrl, pipelineMode } = await chrome.storage.sync.get({
    apiUrl: DEFAULT_API_URL,
    pipelineMode: DEFAULT_PIPELINE_MODE,
  });

  return {
    apiUrl: apiUrl.replace(/\/$/, ''),
    pipelineMode: pipelineMode === 'multi' ? 'multi' : 'single',
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'ENHANCE_PROMPT') {
    return false;
  }

  (async () => {
    try {
      const { apiUrl, pipelineMode } = await getSettings();
      const response = await fetch(`${apiUrl}/api/enhance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: message.prompt,
          mode: pipelineMode,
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
