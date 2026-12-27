// Cookie & Storage Manager — Service Worker (background.js)
// Cookie CRUD, storage reading via scripting API.

importScripts('../ExtPay.js');
const extpay = ExtPay('cookie-manager-pro');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'get-cookies') {
    const url = message.url;
    const domain = message.domain;
    chrome.cookies.getAll({ url }).then(cookies => {
      sendResponse({ cookies });
    }).catch(() => {
      // Fallback: try by domain
      chrome.cookies.getAll({ domain }).then(cookies => {
        sendResponse({ cookies });
      }).catch(() => {
        sendResponse({ cookies: [] });
      });
    });
    return true;
  }

  if (message.type === 'delete-cookie') {
    const { url, name } = message;
    chrome.cookies.remove({ url, name }).then(() => {
      sendResponse({ success: true });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }

  if (message.type === 'delete-all-cookies') {
    const url = message.url;
    chrome.cookies.getAll({ url }).then(async cookies => {
      let deleted = 0;
      for (const cookie of cookies) {
        const cookieUrl = `http${cookie.secure ? 's' : ''}://${cookie.domain.replace(/^\./, '')}${cookie.path}`;
        try {
          await chrome.cookies.remove({ url: cookieUrl, name: cookie.name });
          deleted++;
        } catch {
          // Skip cookies that can't be deleted
        }
      }
      sendResponse({ success: true, deleted });
    }).catch(() => {
      sendResponse({ success: false, deleted: 0 });
    });
    return true;
  }

  if (message.type === 'edit-cookie') {
    const { cookie, newValue } = message;
    const cookieUrl = `http${cookie.secure ? 's' : ''}://${cookie.domain.replace(/^\./, '')}${cookie.path}`;

    const details = {
      url: cookieUrl,
      name: cookie.name,
      value: newValue,
      domain: cookie.domain,
      path: cookie.path,
      secure: cookie.secure,
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite || 'unspecified'
    };

    // Only set expirationDate for persistent cookies
    if (cookie.expirationDate) {
      details.expirationDate = cookie.expirationDate;
    }

    chrome.cookies.set(details).then(result => {
      sendResponse({ success: !!result });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }

  if (message.type === 'get-storage') {
    const tabId = message.tabId;
    chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const local = {};
        const session = {};
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            local[key] = localStorage.getItem(key);
          }
        } catch { /* access denied */ }
        try {
          for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            session[key] = sessionStorage.getItem(key);
          }
        } catch { /* access denied */ }
        return { local, session };
      }
    }).then(results => {
      if (results && results[0] && results[0].result) {
        sendResponse(results[0].result);
      } else {
        sendResponse({ local: {}, session: {} });
      }
    }).catch(() => {
      sendResponse({ local: {}, session: {} });
    });
    return true;
  }

  if (message.type === 'delete-storage-key') {
    const { tabId, storageType, key } = message;
    chrome.scripting.executeScript({
      target: { tabId },
      func: (type, k) => {
        try {
          if (type === 'local') localStorage.removeItem(k);
          else sessionStorage.removeItem(k);
          return true;
        } catch { return false; }
      },
      args: [storageType, key]
    }).then(results => {
      sendResponse({ success: results?.[0]?.result || false });
    }).catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }

  if (message.type === 'add-storage-key') {
    const { tabId, storageType, key, value } = message;
    chrome.scripting.executeScript({
      target: { tabId },
      func: (type, k, v) => {
        try {
          if (type === 'local') localStorage.setItem(k, v);
          else sessionStorage.setItem(k, v);
          return true;
        } catch { return false; }
      },
      args: [storageType, key, value]
    }).then(results => {
      sendResponse({ success: results?.[0]?.result || false });
    }).catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }

  if (message.type === 'get-cm-settings') {
    chrome.storage.local.get(['cmSettings']).then(({ cmSettings }) => {
      sendResponse({
        settings: cmSettings || {
          autoRefresh: false,
          showExpired: false
        }
      });
    });
    return true;
  }

  if (message.type === 'save-cm-settings') {
    chrome.storage.local.set({ cmSettings: message.settings }).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});
