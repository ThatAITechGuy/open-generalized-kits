// Clipboard History Manager — Service Worker (background.js)
// Clipboard monitoring, storage, deduplication, message handlers.

importScripts('../ExtPay.js');
const extpay = ExtPay('clipboard-history-pro');
extpay.startBackground();

// --- Constants ---

const MAX_ENTRIES_FREE = 20;
const MAX_ENTRIES_PAID = 200;
const CLIPBOARD_CHECK_INTERVAL = 2000; // 2 seconds
const ALARM_NAME = 'clipboard-check';

// --- State ---

// (removed unused state variables)

// --- Init ---

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }

  chrome.storage.local.get(['clips', 'settings'], (data) => {
    if (!data.clips) {
      chrome.storage.local.set({ clips: [] });
    }
    if (!data.settings) {
      chrome.storage.local.set({
        settings: {
          maxEntries: MAX_ENTRIES_FREE,
          autoClearDays: 0 // 0 = never
        }
      });
    }
  });

  // Set up alarm for keep-alive (service worker can go idle)
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
});

// --- Alarm Handler (keep-alive + auto-clear) ---

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await autoCleanExpiredClips();
  }
});

// --- Auto-Clear Expired Clips ---

async function autoCleanExpiredClips() {
  try {
    const user = await extpay.getUser();
    if (!user.paid) return; // Auto-clear is a paid feature
  } catch {
    return;
  }

  const { clips = [], settings = {} } = await chrome.storage.local.get(['clips', 'settings']);
  const days = settings.autoClearDays || 0;
  if (days <= 0) return;

  const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000);
  const filtered = clips.filter(c => c.pinned || c.timestamp > cutoff);

  if (filtered.length !== clips.length) {
    await chrome.storage.local.set({ clips: filtered });
  }
}

// --- Add Clip Entry ---

async function addClipEntry(text, source) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) return;

  // Deduplicate: skip if same as last entry
  const { clips = [] } = await chrome.storage.local.get('clips');
  if (clips.length > 0 && clips[0].text === text) return;

  // Determine max entries based on payment status
  let maxEntries = MAX_ENTRIES_FREE;
  try {
    const user = await extpay.getUser();
    if (user.paid) maxEntries = MAX_ENTRIES_PAID;
  } catch {
    // Default to free limit
  }

  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).substring(2, 7),
    text: text,
    timestamp: Date.now(),
    pinned: false,
    source: source || 'Unknown'
  };

  clips.unshift(entry);

  // Enforce limit (keep pinned items even over limit)
  if (clips.length > maxEntries) {
    const pinned = clips.filter(c => c.pinned);
    const unpinned = clips.filter(c => !c.pinned);
    const trimmedUnpinned = unpinned.slice(0, maxEntries - pinned.length);
    const trimmed = [...pinned, ...trimmedUnpinned].sort((a, b) => b.timestamp - a.timestamp);
    await chrome.storage.local.set({ clips: trimmed });
  } else {
    await chrome.storage.local.set({ clips });
  }

}

// --- Keyboard Shortcut Handler ---

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'paste-from-history') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return;

    // Get the most recent clip
    const { clips = [] } = await chrome.storage.local.get('clips');
    if (clips.length === 0) return;

    const latestText = clips[0].text;

    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'paste-text',
        text: latestText
      });
    } catch {
      // Content script not available
    }
  }
});

// --- Message Handlers (from popup and content script) ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'get-history') {
    chrome.storage.local.get(['clips']).then(({ clips = [] }) => {
      sendResponse({ clips });
    });
    return true;
  }

  if (message.type === 'clear-history') {
    chrome.storage.local.get(['clips']).then(({ clips = [] }) => {
      // Keep pinned items unless force clear
      const remaining = message.force ? [] : clips.filter(c => c.pinned);
      chrome.storage.local.set({ clips: remaining }).then(() => {
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (message.type === 'delete-entry') {
    chrome.storage.local.get(['clips']).then(({ clips = [] }) => {
      const filtered = clips.filter(c => c.id !== message.id);
      chrome.storage.local.set({ clips: filtered }).then(() => {
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (message.type === 'toggle-pin') {
    chrome.storage.local.get(['clips']).then(({ clips = [] }) => {
      const clip = clips.find(c => c.id === message.id);
      if (clip) {
        clip.pinned = !clip.pinned;
        chrome.storage.local.set({ clips }).then(() => {
          sendResponse({ success: true, pinned: clip.pinned });
        });
      } else {
        sendResponse({ success: false });
      }
    });
    return true;
  }

  if (message.type === 'search-history') {
    chrome.storage.local.get(['clips']).then(({ clips = [] }) => {
      const query = (message.query || '').toLowerCase().trim();
      if (!query) {
        sendResponse({ clips });
        return;
      }
      const filtered = clips.filter(c =>
        c.text.toLowerCase().includes(query) ||
        (c.source && c.source.toLowerCase().includes(query))
      );
      sendResponse({ clips: filtered });
    });
    return true;
  }

  if (message.type === 'add-clip') {
    addClipEntry(message.text, message.source).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'get-settings') {
    chrome.storage.local.get(['settings']).then(({ settings = {} }) => {
      sendResponse({ settings });
    });
    return true;
  }

  if (message.type === 'save-settings') {
    chrome.storage.local.set({ settings: message.settings }).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'paste-to-active') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.id) {
          sendResponse({ success: false });
          return;
        }
        await chrome.tabs.sendMessage(tab.id, {
          type: 'paste-text',
          text: message.text
        });
        sendResponse({ success: true });
      } catch {
        sendResponse({ success: false });
      }
    })();
    return true;
  }

  if (message.type === 'capture-clipboard') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const source = tab?.title || 'Unknown';

        const [result] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            const ta = document.createElement('textarea');
            ta.style.cssText = 'position:fixed;opacity:0;top:-9999px';
            document.body.appendChild(ta);
            ta.focus();
            document.execCommand('paste');
            const text = ta.value;
            document.body.removeChild(ta);
            return text;
          }
        });

        const text = result?.result;
        if (text && text.trim()) {
          await addClipEntry(text, source);
          sendResponse({ success: true, text });
        } else {
          sendResponse({ success: false });
        }
      } catch {
        sendResponse({ success: false });
      }
    })();
    return true;
  }
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});
