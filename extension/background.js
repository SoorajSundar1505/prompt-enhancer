const DEFAULT_API_URL = 'http://localhost:3000';

async function getApiUrl() {
  const { apiUrl } = await chrome.storage.sync.get({ apiUrl: DEFAULT_API_URL });
  return apiUrl.replace(/\/$/, '');
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'ENHANCE_PROMPT') {
    return false;
  }

  (async () => {
    try {
      const apiUrl = await getApiUrl();
      const response = await fetch(`${apiUrl}/api/enhance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: message.prompt }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error ?? `API error (${response.status})`);
      }

      const data = await response.json();
      sendResponse({ ok: true, finalPrompt: data.finalPrompt });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  })();

  return true;
});
