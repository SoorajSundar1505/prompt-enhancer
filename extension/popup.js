const apiUrlInput = document.getElementById('apiUrl');
const openaiApiKeyInput = document.getElementById('openaiApiKey');
const pipelineModeSelect = document.getElementById('pipelineMode');
const statusEl = document.getElementById('status');

const DEFAULT_API_URL = 'https://prompt-enhancer-production-7cbc.up.railway.app';

Promise.all([
  chrome.storage.sync.get({ apiUrl: DEFAULT_API_URL, pipelineMode: 'single' }),
  chrome.storage.local.get({ openaiApiKey: '' }),
]).then(([sync, local]) => {
  apiUrlInput.value = sync.apiUrl || DEFAULT_API_URL;
  pipelineModeSelect.value = sync.pipelineMode === 'multi' ? 'multi' : 'single';
  openaiApiKeyInput.value = local.openaiApiKey || '';
});

document.getElementById('save').addEventListener('click', async () => {
  const apiUrl = apiUrlInput.value.trim() || DEFAULT_API_URL;
  const pipelineMode = pipelineModeSelect.value === 'multi' ? 'multi' : 'single';
  const openaiApiKey = openaiApiKeyInput.value.trim();

  if (!openaiApiKey) {
    statusEl.style.color = '#c0392b';
    statusEl.textContent = 'Add your OpenAI API key to use Prompt Enhancer.';
    return;
  }

  await chrome.storage.sync.set({ apiUrl, pipelineMode });
  await chrome.storage.local.set({ openaiApiKey });

  statusEl.style.color = '#0a7';
  statusEl.textContent =
    pipelineMode === 'multi'
      ? 'Saved. Multi mode on — using your OpenAI key.'
      : 'Saved. Single mode on — using your OpenAI key.';
});
