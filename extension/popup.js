const apiUrlInput = document.getElementById('apiUrl');
const statusEl = document.getElementById('status');

chrome.storage.sync.get({ apiUrl: 'http://localhost:3000' }, ({ apiUrl }) => {
  apiUrlInput.value = apiUrl;
});

document.getElementById('save').addEventListener('click', async () => {
  const apiUrl = apiUrlInput.value.trim() || 'http://localhost:3000';
  await chrome.storage.sync.set({ apiUrl });
  statusEl.textContent = 'Saved. Auto-enhance is active on supported chat sites.';
});
