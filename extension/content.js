(() => {
  const CHAT_SITES = [
    {
      id: 'chatgpt',
      label: 'ChatGPT',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      inputSelectors: [
        '#prompt-textarea',
        'div.ProseMirror[contenteditable="true"]',
        'textarea[placeholder]',
        'div[contenteditable="true"]',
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
        'div.ProseMirror[contenteditable="true"]',
        'div[contenteditable="true"]',
        'textarea',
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
      hosts: ['meta.ai'],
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

  const FALLBACK_INPUT_SELECTORS = [
    '#prompt-textarea',
    'textarea[placeholder]',
    'div.ProseMirror[contenteditable="true"]',
    'div[contenteditable="true"]',
    'textarea',
  ];

  const FALLBACK_SEND_SELECTORS = [
    '[data-testid="send-button"]',
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button[aria-label*="Submit"]',
    'button[type="submit"]',
  ];

  const BADGE_ID = 'prompt-enhancer-badge';
  const STATUS_ID = 'prompt-enhancer-status';
  let isEnhancing = false;
  let allowNativeSubmit = false;
  let hideTimer = null;
  // Tracks messages in this tab so 2nd+ prompts are treated as follow-ups.
  let messagesSentInSession = 0;

  function getSiteConfig() {
    const host = window.location.hostname.replace(/^www\./, '');
    return (
      CHAT_SITES.find((site) =>
        site.hosts.some((h) => host === h || host.endsWith('.' + h))
      ) || null
    );
  }

  function showBadge(text, isError) {
    let badge = document.getElementById(BADGE_ID);
    if (!badge) {
      badge = document.createElement('div');
      badge.id = BADGE_ID;
      badge.style.cssText =
        'position:fixed;bottom:24px;right:24px;z-index:2147483647;padding:10px 14px;' +
        'border-radius:8px;font:13px/1.4 system-ui,sans-serif;color:#fff;' +
        'box-shadow:0 4px 16px rgba(0,0,0,0.2);pointer-events:none;max-width:320px;';
      document.documentElement.appendChild(badge);
    }
    badge.textContent = text;
    badge.style.background = isError ? '#c0392b' : '#1a73e8';

    if (hideTimer) clearTimeout(hideTimer);
  }

  function hideBadge(delayMs) {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      var badge = document.getElementById(BADGE_ID);
      if (badge) badge.remove();
    }, delayMs == null ? 1200 : delayMs);
  }

  function showStatus(label) {
    var status = document.getElementById(STATUS_ID);
    if (!status) {
      status = document.createElement('div');
      status.id = STATUS_ID;
      status.style.cssText =
        'position:fixed;top:12px;right:12px;z-index:2147483647;padding:6px 10px;' +
        'border-radius:999px;font:12px/1.3 system-ui,sans-serif;color:#fff;' +
        'background:#0f9d58;box-shadow:0 2px 10px rgba(0,0,0,0.18);pointer-events:none;';
      document.documentElement.appendChild(status);
    }
    status.textContent = 'Prompt Enhancer · ' + label;
  }

  function isVisible(el) {
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function queryFirst(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && isVisible(el)) return el;
    }
    return null;
  }

  function findInput() {
    var site = getSiteConfig();
    var selectors = site
      ? site.inputSelectors.concat(FALLBACK_INPUT_SELECTORS)
      : FALLBACK_INPUT_SELECTORS;
    return queryFirst(selectors);
  }

  function findSendButton() {
    var site = getSiteConfig();
    var selectors = site
      ? site.sendSelectors.concat(FALLBACK_SEND_SELECTORS)
      : FALLBACK_SEND_SELECTORS;

    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && isVisible(el) && !el.disabled) return el;
    }
    return null;
  }

  function getInputText(el) {
    if (!el) return '';
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      return (el.value || '').trim();
    }
    return ((el.innerText || el.textContent || '') + '').trim();
  }

  function setInputText(el, text) {
    if (!el) return;

    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      el.focus();
      el.value = text;
      el.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return;
    }

    el.focus();
    el.textContent = text;
    el.dispatchEvent(new InputEvent('input', { bubbles: true }));
  }

  function enhanceViaBackground(prompt, isFollowUp) {
    return new Promise(function (resolve, reject) {
      chrome.runtime.sendMessage(
        { type: 'ENHANCE_PROMPT', prompt: prompt, isFollowUp: !!isFollowUp },
        function (response) {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (!response || !response.ok) {
            reject(new Error((response && response.error) || 'Enhancement failed'));
            return;
          }
          resolve(response.finalPrompt);
        }
      );
    });
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function handleSubmit(event) {
    if (allowNativeSubmit) {
      allowNativeSubmit = false;
      return;
    }

    if (isEnhancing) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    var input = findInput();
    var rawPrompt = getInputText(input);
    if (!rawPrompt || rawPrompt.length < 2) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    isEnhancing = true;
    // Follow-ups like "make it shorter" are sent as-is (no rewrite).
    var followUpCue =
      /^(also|and\b|but\b|ok\b|okay\b|yes\b|make it|make this|change\b|update\b|add\b|more\b|less\b|shorter|longer|rewrite\b|continue\b|instead\b)/i.test(
        rawPrompt
      ) ||
      /\b(it|this|that|those|previous|earlier|as before)\b/i.test(rawPrompt);
    var isFollowUp = messagesSentInSession > 0 && followUpCue;

    if (isFollowUp) {
      showBadge('Follow-up — sending as written...');
      await sleep(80);
      allowNativeSubmit = true;
      var followSend = findSendButton();
      if (followSend) {
        followSend.click();
      } else if (input) {
        input.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })
        );
      }
      messagesSentInSession += 1;
      hideBadge(1000);
      isEnhancing = false;
      return;
    }

    showBadge('Enhancing your prompt...');

    try {
      var finalPrompt = await enhanceViaBackground(rawPrompt, false);
      setInputText(input, finalPrompt);
      showBadge('Prompt enhanced — sending...');

      await sleep(150);

      allowNativeSubmit = true;
      var sendButton = findSendButton();
      if (sendButton) {
        sendButton.click();
      } else if (input) {
        input.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })
        );
      }

      messagesSentInSession += 1;
      hideBadge(1500);
    } catch (error) {
      showBadge(
        error && error.message ? error.message : 'Enhancement failed — sending original',
        true
      );
      hideBadge(3000);

      allowNativeSubmit = true;
      var fallbackSend = findSendButton();
      if (fallbackSend) fallbackSend.click();
    } finally {
      isEnhancing = false;
    }
  }

  function onKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;

    var input = findInput();
    if (!input) return;
    if (event.target !== input && !input.contains(event.target)) return;

    handleSubmit(event);
  }

  function onClick(event) {
    var sendButton = findSendButton();
    if (!sendButton) return;
    if (event.target !== sendButton && !sendButton.contains(event.target)) return;

    handleSubmit(event);
  }

  function boot() {
    var site = getSiteConfig();
    var label = (site && site.label) || 'Chat';
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('click', onClick, true);
    showStatus(label);
    showBadge('Prompt Enhancer active (' + label + ')');
    hideBadge(4000);
    console.log('[Prompt Enhancer] content script loaded on', window.location.hostname);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
