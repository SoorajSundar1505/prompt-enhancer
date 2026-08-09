const apiUrlInput = document.getElementById('apiUrl');
const pipelineModeSelect = document.getElementById('pipelineMode');
const statusEl = document.getElementById('status');

chrome.storage.sync.get(
  { apiUrl: 'http://localhost:3000', pipelineMode: 'single' },
  ({ apiUrl, pipelineMode }) => {
    apiUrlInput.value = apiUrl;
    pipelineModeSelect.value = pipelineMode === 'multi' ? 'multi' : 'single';
  }
);

document.getElementById('save').addEventListener('click', async () => {
  const apiUrl = apiUrlInput.value.trim() || 'http://localhost:3000';
  const pipelineMode = pipelineModeSelect.value === 'multi' ? 'multi' : 'single';

  await chrome.storage.sync.set({ apiUrl, pipelineMode });
  statusEl.textContent =
    pipelineMode === 'multi'
      ? 'Saved. Multi mode on (3 AI calls per prompt).'
      : 'Saved. Single mode on (1 AI call per prompt).';
});
