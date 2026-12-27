// Quick Notes — Service Worker (background.js)
// Note CRUD, site-note matching, storage management.

importScripts('../ExtPay.js');
const extpay = ExtPay('quick-notes-pro');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'get-notes') {
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      const globalNotes = notes.filter(n => n.url === 'global');
      sendResponse({ notes: globalNotes });
    });
    return true;
  }

  if (message.type === 'get-all-notes') {
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      sendResponse({ notes });
    });
    return true;
  }

  if (message.type === 'get-site-notes') {
    const hostname = message.hostname;
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      const siteNotes = notes.filter(n => n.url === hostname);
      sendResponse({ notes: siteNotes });
    });
    return true;
  }

  if (message.type === 'save-note') {
    const note = message.note;
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      const existingIndex = notes.findIndex(n => n.id === note.id);
      if (existingIndex >= 0) {
        notes[existingIndex] = { ...notes[existingIndex], ...note, updated: Date.now() };
      } else {
        notes.unshift({
          id: note.id || generateId(),
          text: note.text || '',
          url: note.url || 'global',
          color: note.color || 'yellow',
          created: Date.now(),
          updated: Date.now()
        });
      }
      chrome.storage.local.set({ notes }).then(() => {
        sendResponse({ success: true, notes });
      });
    });
    return true;
  }

  if (message.type === 'delete-note') {
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      notes = notes.filter(n => n.id !== message.noteId);
      chrome.storage.local.set({ notes }).then(() => {
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (message.type === 'get-settings') {
    chrome.storage.local.get(['qnSettings']).then(({ qnSettings }) => {
      sendResponse({
        settings: qnSettings || {
          defaultColor: 'yellow',
          autoSaveInterval: 2000
        }
      });
    });
    return true;
  }

  if (message.type === 'save-settings') {
    chrome.storage.local.set({ qnSettings: message.settings }).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'export-notes') {
    chrome.storage.local.get(['notes']).then(({ notes = [] }) => {
      sendResponse({ notes });
    });
    return true;
  }
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});

// --- Helpers ---

function generateId() {
  return 'note_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
}
