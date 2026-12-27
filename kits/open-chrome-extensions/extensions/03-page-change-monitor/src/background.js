// Page Change Monitor — Service Worker
// Core engine: alarm-based page checking, hash comparison, notifications.

importScripts('../ExtPay.js');
const extpay = ExtPay('page-change-monitor');
extpay.startBackground();

const DEFAULT_INTERVAL = 30; // minutes (free tier)
const MIN_INTERVAL_PAID = 1;
const MAX_FREE_PAGES = 3;
const MAX_FREE_HISTORY = 5;

// --- Alarm Setup ---

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }

  await initializeAlarm();
});

chrome.runtime.onStartup.addListener(async () => {
  await initializeAlarm();
});

async function initializeAlarm() {
  const { settings } = await chrome.storage.local.get("settings");
  const interval = settings?.checkInterval || DEFAULT_INTERVAL;
  chrome.alarms.create("check-pages", { periodInMinutes: interval });
}

// --- Alarm Handler ---

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "check-pages") {
    await checkAllPages();
  }
});

// --- Page Checking Engine ---

async function checkAllPages() {
  const { monitoredPages = [] } = await chrome.storage.local.get("monitoredPages");
  if (monitoredPages.length === 0) return;

  for (const page of monitoredPages) {
    if (!page.enabled) continue;

    try {
      const response = await fetch(page.url, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        page.lastError = `HTTP ${response.status}`;
        page.lastChecked = Date.now();
        continue;
      }

      const html = await response.text();
      const content = extractContent(html, page.selector);
      const hash = await hashContent(content);

      if (page.lastHash && hash !== page.lastHash) {
        await onChangeDetected(page, content);
      }

      page.lastHash = hash;
      page.lastContent = content.substring(0, 5000);
      page.lastChecked = Date.now();
      page.lastError = null;
      page.checkCount = (page.checkCount || 0) + 1;

    } catch (err) {
      page.lastError = err.message || "Network error";
      page.lastChecked = Date.now();
    }
  }

  await chrome.storage.local.set({ monitoredPages });
}

// --- Content Extraction ---
// Note: DOMParser is not available in MV3 service workers.
// We use regex-based extraction instead.

function extractContent(html, selector) {
  // Strip scripts, styles, and HTML tags to get text content
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // If selector is an ID, try to extract that section
  if (selector) {
    const idMatch = selector.match(/^#([\w-]+)$/);
    if (idMatch) {
      const regex = new RegExp(`id=["']${idMatch[1]}["'][^>]*>([\\s\\S]*?)(?=<\\/div>|<\\/section>|<\\/article>|<\\/main>)`, "i");
      const match = html.match(regex);
      if (match) {
        text = match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      }
    }
    // For class/tag selectors, we'll rely on content script injection in a future update
  }

  return text;
}

// --- Hashing ---

async function hashContent(content) {
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

// --- Change Detection ---

async function onChangeDetected(page, newContent) {
  const { changeHistory = [] } = await chrome.storage.local.get("changeHistory");

  changeHistory.unshift({
    url: page.url,
    title: page.title,
    timestamp: Date.now(),
    oldContent: page.lastContent || "",
    newContent: newContent.substring(0, 5000)
  });

  if (changeHistory.length > 500) changeHistory.length = 500;
  await chrome.storage.local.set({ changeHistory });

  chrome.notifications.create(`change-${Date.now()}`, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Page Changed!",
    message: `${page.title || page.url} has been updated`,
    priority: 2
  });

  // Update badge
  const { unreadChanges = 0 } = await chrome.storage.local.get("unreadChanges");
  const newCount = unreadChanges + 1;
  await chrome.storage.local.set({ unreadChanges: newCount });
  chrome.action.setBadgeText({ text: String(newCount) });
  chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
}

// --- Notification click opens page ---

chrome.notifications.onClicked.addListener(async (notificationId) => {
  if (notificationId.startsWith("change-")) {
    const { changeHistory = [] } = await chrome.storage.local.get("changeHistory");
    if (changeHistory.length > 0) {
      chrome.tabs.create({ url: changeHistory[0].url });
    }
  }
});

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "add-page":
      addMonitoredPage(message.page).then(sendResponse);
      return true;
    case "remove-page":
      removeMonitoredPage(message.url).then(sendResponse);
      return true;
    case "toggle-page":
      togglePage(message.url).then(sendResponse);
      return true;
    case "check-now":
      checkAllPages().then(() => sendResponse({ success: true }));
      return true;
    case "get-pages":
      chrome.storage.local.get("monitoredPages").then(data => {
        sendResponse({ pages: data.monitoredPages || [] });
      });
      return true;
    case "get-history":
      chrome.storage.local.get("changeHistory").then(data => {
        sendResponse({ history: data.changeHistory || [] });
      });
      return true;
    case "clear-history":
      chrome.storage.local.set({ changeHistory: [] }).then(() => {
        sendResponse({ success: true });
      });
      return true;
    case "clear-badge":
      chrome.storage.local.set({ unreadChanges: 0 });
      chrome.action.setBadgeText({ text: "" });
      sendResponse({ success: true });
      return false;
    case "update-interval":
      updateCheckInterval(message.interval).then(sendResponse);
      return true;
    case "element-selected":
      // Forward to popup
      chrome.runtime.sendMessage(message);
      sendResponse({ success: true });
      return false;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

async function addMonitoredPage(page) {
  const { monitoredPages = [] } = await chrome.storage.local.get("monitoredPages");

  // Check duplicate
  if (monitoredPages.some(p => p.url === page.url)) {
    return { success: false, error: "Page already monitored" };
  }

  // Check free tier limit
  if (monitoredPages.length >= MAX_FREE_PAGES) {
    try {
      const user = await extpay.getUser();
      if (!user.paid) {
        return { success: false, error: `Free tier allows ${MAX_FREE_PAGES} pages. Upgrade to PRO for unlimited.` };
      }
    } catch {
      return { success: false, error: `Free tier allows ${MAX_FREE_PAGES} pages. Upgrade to PRO for unlimited.` };
    }
  }

  monitoredPages.push({
    url: page.url,
    title: page.title || page.url,
    selector: page.selector || null,
    keyword: page.keyword || null,
    enabled: true,
    lastHash: null,
    lastContent: null,
    lastChecked: null,
    lastError: null,
    checkCount: 0,
    addedAt: Date.now()
  });

  await chrome.storage.local.set({ monitoredPages });
  return { success: true, count: monitoredPages.length };
}

async function removeMonitoredPage(url) {
  const { monitoredPages = [] } = await chrome.storage.local.get("monitoredPages");
  const filtered = monitoredPages.filter(p => p.url !== url);
  await chrome.storage.local.set({ monitoredPages: filtered });
  return { success: true };
}

async function togglePage(url) {
  const { monitoredPages = [] } = await chrome.storage.local.get("monitoredPages");
  const page = monitoredPages.find(p => p.url === url);
  if (page) {
    page.enabled = !page.enabled;
    await chrome.storage.local.set({ monitoredPages });
  }
  return { success: true, enabled: page?.enabled };
}

async function updateCheckInterval(interval) {
  const settings = { checkInterval: Math.max(1, interval) };
  await chrome.storage.local.set({ settings });
  chrome.alarms.clear("check-pages");
  chrome.alarms.create("check-pages", { periodInMinutes: interval });
  return { success: true };
}
