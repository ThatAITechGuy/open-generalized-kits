// Page Change Monitor — Popup Logic
// Dashboard: manage monitored pages, view change history, settings.

const extpay = ExtPay('page-change-monitor');

// --- State ---
let isPaid = false;

// --- DOM Refs ---
const addUrlInput = document.getElementById("add-url");
const addTitleInput = document.getElementById("add-title");
const addSelectorInput = document.getElementById("add-selector");
const addKeywordInput = document.getElementById("add-keyword");
const addCurrentBtn = document.getElementById("add-current-btn");
const pickElementBtn = document.getElementById("pick-element-btn");
const addPageBtn = document.getElementById("add-page-btn");
const pagesList = document.getElementById("pages-list");
const checkAllBtn = document.getElementById("check-all-btn");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history-btn");
const checkIntervalSelect = document.getElementById("check-interval");
const exportBtn = document.getElementById("export-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  loadPages();
  loadHistory();
  loadSettings();
  setupListeners();
  clearBadge();

  // Load theme preference
  const { theme } = await chrome.storage.local.get('theme');
  if (theme === 'dark') document.body.classList.add('dark-mode');
  else if (theme === 'light') document.body.classList.remove('dark-mode');
  // else: follow system preference (default)
}

async function checkPaymentStatus() {
  try {
    const user = await extpay.getUser();
    isPaid = user.paid;
  } catch {
    isPaid = false;
  }
  if (!isPaid) {
    upgradeBanner.classList.remove("hidden");
  } else {
    upgradeBanner.classList.add("hidden");
  }
}

function clearBadge() {
  chrome.runtime.sendMessage({ type: "clear-badge" });
}

// --- Tabs ---

function setupTabs() {
  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    });
  });
}

// --- Load Pages ---

async function loadPages() {
  const response = await chrome.runtime.sendMessage({ type: "get-pages" });
  renderPages(response?.pages || []);
}

function renderPages(pages) {
  if (!pages || pages.length === 0) {
    pagesList.innerHTML = '<div class="empty-state">No pages monitored yet. Add a URL above!</div>';
    return;
  }

  pagesList.innerHTML = pages.map(p => {
    const statusClass = p.lastError ? "error" : (p.lastHash ? "ok" : "pending");
    const statusLabel = p.lastError ? "Error" : (p.lastHash ? "Active" : "Pending");
    const lastChecked = p.lastChecked ? getTimeAgo(p.lastChecked) : "Never";
    const disabledClass = p.enabled ? "" : " disabled";
    const errorClass = p.lastError ? " has-error" : "";

    return `<div class="page-item${disabledClass}${errorClass}">
      <div class="page-top">
        <span class="page-title" title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</span>
        <div class="page-controls">
          <button class="toggle-btn" data-url="${escapeAttr(p.url)}">${p.enabled ? "Pause" : "Resume"}</button>
          <button class="check-btn" data-url="${escapeAttr(p.url)}">Check</button>
          <button class="delete" data-url="${escapeAttr(p.url)}">Del</button>
        </div>
      </div>
      <div class="page-url" title="${escapeHtml(p.url)}">${escapeHtml(truncateUrl(p.url))}</div>
      ${p.selector ? `<div class="page-selector-info">${escapeHtml(p.selector)}</div>` : ""}
      <div class="page-meta">
        <span><span class="status-dot ${statusClass}"></span>${statusLabel}</span>
        <span>Checked: ${lastChecked}</span>
        <span>${p.checkCount || 0} checks</span>
      </div>
      ${p.lastError ? `<div class="page-error">${escapeHtml(p.lastError)}</div>` : ""}
    </div>`;
  }).join("");

  // Event delegation
  pagesList.querySelectorAll(".toggle-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "toggle-page", url: btn.dataset.url });
      loadPages();
    });
  });

  pagesList.querySelectorAll(".check-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      btn.textContent = "...";
      await chrome.runtime.sendMessage({ type: "check-now" });
      await loadPages();
    });
  });

  pagesList.querySelectorAll(".delete").forEach(btn => {
    btn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "remove-page", url: btn.dataset.url });
      loadPages();
    });
  });
}

// --- Load History ---

async function loadHistory() {
  const response = await chrome.runtime.sendMessage({ type: "get-history" });
  renderHistory(response?.history || []);
}

function renderHistory(history) {
  if (!history || history.length === 0) {
    historyList.innerHTML = '<div class="empty-state">No changes detected yet</div>';
    return;
  }

  historyList.innerHTML = history.slice(0, 50).map(item => {
    const diff = computeSimpleDiff(item.oldContent, item.newContent);
    return `<div class="history-item">
      <div class="history-top">
        <span class="history-title">${escapeHtml(item.title || "Page")}</span>
        <span class="history-time">${getTimeAgo(item.timestamp)}</span>
      </div>
      <div class="history-url">${escapeHtml(item.url)}</div>
      <div class="diff-preview">${diff}</div>
      <div class="history-actions">
        <button class="visit-btn" data-url="${escapeAttr(item.url)}">Visit Page</button>
      </div>
    </div>`;
  }).join("");

  historyList.querySelectorAll(".visit-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      chrome.tabs.create({ url: btn.dataset.url });
      trackCoreFeatureUse();
    });
  });
}

// --- Simple Diff ---

function computeSimpleDiff(oldText, newText) {
  if (!oldText) return `<span class="diff-added">${escapeHtml(newText.substring(0, 300))}</span>`;

  const oldWords = oldText.split(/\s+/).slice(0, 50);
  const newWords = newText.split(/\s+/).slice(0, 50);

  let result = "";
  const maxLen = Math.max(oldWords.length, newWords.length);

  for (let i = 0; i < Math.min(maxLen, 50); i++) {
    if (i >= oldWords.length) {
      result += `<span class="diff-added">${escapeHtml(newWords[i])}</span> `;
    } else if (i >= newWords.length) {
      result += `<span class="diff-removed">${escapeHtml(oldWords[i])}</span> `;
    } else if (oldWords[i] !== newWords[i]) {
      result += `<span class="diff-removed">${escapeHtml(oldWords[i])}</span> `;
      result += `<span class="diff-added">${escapeHtml(newWords[i])}</span> `;
    } else {
      result += escapeHtml(newWords[i]) + " ";
    }
  }

  return result || "(no visible text changes)";
}

// --- Setup Listeners ---

function setupListeners() {
  // Add current tab URL
  addCurrentBtn.addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      addUrlInput.value = tab.url;
      addTitleInput.value = tab.title || "";
    }
  });

  // Pick element from page
  pickElementBtn.addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    await chrome.tabs.sendMessage(tab.id, { type: "start-selector" });
    // Close popup so user can interact with page
    window.close();
  });

  // Listen for element selection result
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "element-selected") {
      addSelectorInput.value = message.selector;
    }
  });

  // Add page
  addPageBtn.addEventListener("click", async () => {
    const url = addUrlInput.value.trim();
    if (!url) { addUrlInput.focus(); return; }

    try {
      new URL(url); // Validate URL
    } catch {
      addUrlInput.style.borderColor = "#ef4444";
      return;
    }

    const page = {
      url,
      title: addTitleInput.value.trim() || url,
      selector: addSelectorInput.value.trim() || null,
      keyword: addKeywordInput.value.trim() || null
    };

    const result = await chrome.runtime.sendMessage({ type: "add-page", page });
    if (result?.success) {
      addUrlInput.value = "";
      addTitleInput.value = "";
      addSelectorInput.value = "";
      addKeywordInput.value = "";
      trackCoreFeatureUse();
      loadPages();
    } else {
      alert(result?.error || "Failed to add page");
    }
  });

  // Check all now
  checkAllBtn.addEventListener("click", async () => {
    checkAllBtn.textContent = "Checking...";
    checkAllBtn.disabled = true;
    await chrome.runtime.sendMessage({ type: "check-now" });
    await loadPages();
    checkAllBtn.textContent = "Check All Now";
    checkAllBtn.disabled = false;
  });

  // Clear history
  clearHistoryBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "clear-history" });
    renderHistory([]);
  });

  // Interval change
  checkIntervalSelect.addEventListener("change", async () => {
    const interval = parseInt(checkIntervalSelect.value);
    if (!isPaid && interval < 30) {
      shakeBanner();
      trackPaywallHit();
      checkIntervalSelect.value = "30";
      return;
    }
    await chrome.runtime.sendMessage({ type: "update-interval", interval });
  });

  // Export
  exportBtn.addEventListener("click", async () => {
    const data = await chrome.storage.local.get(null);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "page-monitor-export.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Upgrade
  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// --- Load Settings ---

async function loadSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  if (settings?.checkInterval) {
    checkIntervalSelect.value = String(settings.checkInterval);
  }
}

// --- Helpers ---

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML;
}

function escapeAttr(str) {
  return (str || "").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function truncateUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 30 ? u.pathname.substring(0, 30) + "..." : u.pathname;
    return u.hostname + path;
  } catch {
    return url.substring(0, 50);
  }
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

// --- Go ---
init();

/* ── Review Prompt System ── */
(function initReviewPrompt() {
  const EXTENSION_ID = 'YOUR_EXTENSION_ID';
  const REVIEW_URL = `https://chromewebstore.google.com/detail/${EXTENSION_ID}/reviews`;
  const MIN_USES = 5;
  const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
  const SK = {
    useCount: 'review_useCount',
    rated: 'review_rated',
    dismissed: 'review_dismissed',
    dismissedAt: 'review_dismissedAt',
    lastPaywall: 'review_lastPaywall'
  };
  chrome.storage.local.get(Object.values(SK), (data) => {
    if (data[SK.rated]) return;
    if (data[SK.dismissed]) {
      const elapsed = Date.now() - (data[SK.dismissedAt] || 0);
      if (elapsed < COOLDOWN_MS) return;
    }
    if (data[SK.lastPaywall]) {
      const since = Date.now() - data[SK.lastPaywall];
      if (since < 10 * 60 * 1000) return;
    }
    const useCount = data[SK.useCount] || 0;
    if (useCount < MIN_USES) return;
    const bar = document.getElementById('review-bar');
    if (!bar) return;
    bar.classList.remove('hidden');
    document.getElementById('review-bar-rate').href = REVIEW_URL;
    document.getElementById('review-bar-rate').addEventListener('click', () => {
      chrome.storage.local.set({ [SK.rated]: true });
      bar.classList.add('hidden');
    });
    document.getElementById('review-bar-dismiss').addEventListener('click', () => {
      chrome.storage.local.set({ [SK.dismissed]: true, [SK.dismissedAt]: Date.now() });
      bar.classList.add('hidden');
    });
  });
})();

function trackCoreFeatureUse() {
  chrome.storage.local.get('review_useCount', (data) => {
    chrome.storage.local.set({ review_useCount: (data.review_useCount || 0) + 1 });
  });
}

function trackPaywallHit() {
  chrome.storage.local.set({ review_lastPaywall: Date.now() });
}
