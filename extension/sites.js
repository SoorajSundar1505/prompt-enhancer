export const CHAT_SITES = [
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    inputSelectors: [
      '#prompt-textarea',
      'textarea[placeholder]',
      'div[contenteditable="true"][data-testid="composer-text-input"]',
      '[data-testid="composer-text-input"]',
    ],
    sendSelectors: [
      '[data-testid="send-button"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
    ],
  },
  {
    id: 'claude',
    label: 'Claude',
    hosts: ['claude.ai'],
    inputSelectors: [
      'div[contenteditable="true"]',
      'textarea',
      'div.ProseMirror[contenteditable="true"]',
    ],
    sendSelectors: [
      'button[aria-label*="Send"]',
      'button[type="submit"]',
      'button[data-testid="send-button"]',
    ],
  },
  {
    id: 'gemini',
    label: 'Gemini',
    hosts: ['gemini.google.com'],
    inputSelectors: [
      'rich-textarea div[contenteditable="true"]',
      'div[contenteditable="true"]',
      'textarea',
    ],
    sendSelectors: [
      'button[aria-label*="Send"]',
      'button.send-button',
      'button[mattooltip*="Send"]',
    ],
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    hosts: ['perplexity.ai'],
    inputSelectors: ['textarea', 'div[contenteditable="true"]'],
    sendSelectors: [
      'button[aria-label*="Submit"]',
      'button[aria-label*="Send"]',
      'button[type="submit"]',
    ],
  },
  {
    id: 'poe',
    label: 'Poe',
    hosts: ['poe.com'],
    inputSelectors: ['textarea', 'div[contenteditable="true"]'],
    sendSelectors: ['button[data-testid="send-button"]', 'button[type="submit"]'],
  },
  {
    id: 'copilot',
    label: 'Copilot',
    hosts: ['copilot.microsoft.com'],
    inputSelectors: ['textarea', 'div[contenteditable="true"]'],
    sendSelectors: ['button[aria-label*="Submit"]', 'button[type="submit"]'],
  },
  {
    id: 'meta-ai',
    label: 'Meta AI',
    hosts: ['meta.ai', 'www.meta.ai'],
    inputSelectors: ['textarea', 'div[contenteditable="true"]'],
    sendSelectors: ['button[type="submit"]', 'button[aria-label*="Send"]'],
  },
  {
    id: 'grok',
    label: 'Grok',
    hosts: ['grok.com', 'x.com'],
    inputSelectors: ['textarea', 'div[contenteditable="true"]'],
    sendSelectors: ['button[data-testid="send"]', 'button[aria-label*="Send"]'],
  },
];

export const FALLBACK_INPUT_SELECTORS = [
  '#prompt-textarea',
  'textarea[placeholder]',
  'div.ProseMirror[contenteditable="true"]',
  'div[contenteditable="true"]',
  'textarea',
];

export const FALLBACK_SEND_SELECTORS = [
  '[data-testid="send-button"]',
  'button[aria-label*="Send"]',
  'button[aria-label*="send"]',
  'button[aria-label*="Submit"]',
  'button[type="submit"]',
];

export function getSiteConfig() {
  const host = window.location.hostname.replace(/^www\./, '');
  return (
    CHAT_SITES.find((site) => site.hosts.some((h) => host === h || host.endsWith(`.${h}`))) ??
    null
  );
}
