// JSON Viewer & Formatter — Service Worker (background.js)
// Settings management and ExtPay integration.

importScripts('../ExtPay.js');
const extpay = ExtPay('json-viewer-pro');
extpay.startBackground();

// --- Default Settings ---

const DEFAULT_SETTINGS = {
  theme: 'light',
  expandDepth: 2,
  fontSize: 13,
  autoDetect: true
};

// --- Install Handler ---

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }

  const { settings } = await chrome.storage.local.get('settings');
  if (!settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  }
});

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'get-settings') {
    chrome.storage.local.get(['settings']).then(({ settings }) => {
      sendResponse({ settings: settings || DEFAULT_SETTINGS });
    });
    return true;
  }

  if (message.type === 'update-settings') {
    chrome.storage.local.get(['settings']).then(async ({ settings }) => {
      const updated = { ...(settings || DEFAULT_SETTINGS), ...message.settings };
      await chrome.storage.local.set({ settings: updated });
      sendResponse({ settings: updated });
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