// Readability Mode — Service Worker (background.js)
// Settings management, stats tracking, keyboard shortcut handler.

importScripts('../ExtPay.js');
const extpay = ExtPay('readability-mode-pro');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

// --- Default Settings ---

const DEFAULT_SETTINGS = {
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.6,
  maxWidth: 700,
  theme: 'light',
  autoEnable: false
};

// --- Keyboard Shortcut Handler ---

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-reader') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  // Skip chrome:// and other restricted pages
  if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('about:')) return;

  try {
    // Inject content script + CSS if not already injected
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ['src/content.css']
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['src/content.js']
    });
  } catch (e) {
    // Content script may already be injected, that's fine
  }

  // Retry sending toggle message with increasing delay
  for (const delay of [100, 300, 800]) {
    await new Promise(r => setTimeout(r, delay));
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'toggle-reader' });
      break;
    } catch {
      // Content script may not be ready yet, retry
    }
  }
});

// --- Stats Helpers ---

async function incrementStats() {
  const today = new Date().toISOString().split('T')[0];
  const { stats = {} } = await chrome.storage.local.get('stats');

  if (!stats.dailyCounts) stats.dailyCounts = {};
  if (!stats.dailyCounts[today]) stats.dailyCounts[today] = 0;
  stats.dailyCounts[today]++;

  stats.totalPages = (stats.totalPages || 0) + 1;
  stats.totalTimeSaved = (stats.totalTimeSaved || 0) + 2; // ~2 min saved per article by removing clutter

  // Clean old daily counts (keep last 30 days)
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  const cutoffStr = cutoff.toISOString().split('T')[0];
  for (const key of Object.keys(stats.dailyCounts)) {
    if (key < cutoffStr) delete stats.dailyCounts[key];
  }

  await chrome.storage.local.set({ stats });
  return stats;
}

async function getStats() {
  const today = new Date().toISOString().split('T')[0];
  const { stats = {} } = await chrome.storage.local.get('stats');
  return {
    todayPages: (stats.dailyCounts && stats.dailyCounts[today]) || 0,
    totalPages: stats.totalPages || 0,
    totalTimeSaved: stats.totalTimeSaved || 0
  };
}

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'get-settings') {
    chrome.storage.local.get(['settings']).then(({ settings }) => {
      sendResponse({ settings: settings || DEFAULT_SETTINGS });
    });
    return true;
  }

  if (message.type === 'update-settings') {
    chrome.storage.local.set({ settings: message.settings }).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'get-stats') {
    getStats().then(stats => {
      sendResponse({ stats });
    });
    return true;
  }

  if (message.type === 'increment-stats') {
    incrementStats().then(() => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'get-payment-status') {
    extpay.getUser().then(user => {
      sendResponse({ paid: user.paid });
    }).catch(() => {
      sendResponse({ paid: false });
    });
    return true;
  }
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});
