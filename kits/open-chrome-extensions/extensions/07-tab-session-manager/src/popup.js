// Tab Session Manager — Popup Logic
// Save, restore, rename, delete sessions. View current tabs. Settings.

const extpay = ExtPay('tab-session-manager');

// --- State ---
let isPaid = false;
const MAX_FREE_SESSIONS = 3;

// --- DOM Refs ---
const saveSessionBtn = document.getElementById("save-session-btn");
const saveNameRow = document.getElementById("save-name-row");
const saveNameInput = document.getElementById("save-name-input");
const saveNameConfirm = document.getElementById("save-name-confirm");
const saveNameCancel = document.getElementById("save-name-cancel");
const sessionsList = document.getElementById("sessions-list");
const saveCurrentBtn = document.getElementById("save-current-btn");
const currentWindows = document.getElementById("current-windows");
const autoSaveToggle = document.getElementById("auto-save-toggle");
const autoSaveInterval = document.getElementById("auto-save-interval");
const maxSessionsSelect = document.getElementById("max-sessions");
const exportBtn = document.getElementById("export-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  loadSessions();
  loadSettings();
  setupListeners();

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

// --- Tabs ---

function setupTabs() {
  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");

      // Load current tabs when switching to Current tab
      if (tab.dataset.tab === "current") {
        loadCurrentTabs();
      }
    });
  });
}

// ============================================================
// SESSIONS TAB
// ============================================================

async function loadSessions() {
  const response = await chrome.runtime.sendMessage({ type: "get-sessions" });
  renderSessions(response?.sessions || []);
}

function renderSessions(sessions) {
  if (!sessions || sessions.length === 0) {
    sessionsList.innerHTML = '<div class="empty-state">No saved sessions yet. Click above to save one!</div>';
    return;
  }

  sessionsList.innerHTML = sessions.map(session => {
    const date = getTimeAgo(session.created);
    const faviconPreview = (session.tabs || []).slice(0, 12).map(t => {
      if (t.favIconUrl && !t.favIconUrl.startsWith("chrome://")) {
        return `<div class="tab-favicon"><img src="${escapeAttr(t.favIconUrl)}" onerror="this.style.display='none'"></div>`;
      }
      return `<div class="tab-favicon"></div>`;
    }).join("");

    return `<div class="session-card" data-id="${escapeAttr(session.id)}">
      <div class="session-top">
        <input class="session-name" value="${escapeAttr(session.name)}" data-id="${escapeAttr(session.id)}" maxlength="60">
        <div class="session-controls">
          <button class="restore-btn" data-id="${escapeAttr(session.id)}">Restore</button>
          <button class="restore-new-btn" data-id="${escapeAttr(session.id)}">New Win</button>
          <button class="delete-btn" data-id="${escapeAttr(session.id)}">Del</button>
        </div>
      </div>
      <div class="session-meta">
        <span class="tab-count-badge">${session.tabCount || (session.tabs || []).length} tabs</span>
        ${session.groups && session.groups.length > 0 ? `<span class="window-count-badge">${session.groups.length} groups</span>` : ""}
        <span class="session-date">${date}</span>
      </div>
      <div class="session-tabs-preview">${faviconPreview}</div>
    </div>`;
  }).join("");

  // --- Event Delegation ---

  // Rename session (inline edit)
  sessionsList.querySelectorAll(".session-name").forEach(input => {
    input.addEventListener("change", async () => {
      const newName = input.value.trim();
      if (!newName) return;
      await chrome.runtime.sendMessage({
        type: "rename-session",
        sessionId: input.dataset.id,
        name: newName
      });
    });
  });

  // Restore session
  sessionsList.querySelectorAll(".restore-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      btn.textContent = "...";
      const result = await chrome.runtime.sendMessage({
        type: "restore-session",
        sessionId: btn.dataset.id,
        inNewWindow: false
      });
      if (result?.success) {
        btn.textContent = "Done!";
        setTimeout(() => { btn.textContent = "Restore"; }, 1000);
        trackCoreFeatureUse();
      } else {
        btn.textContent = "Error";
        setTimeout(() => { btn.textContent = "Restore"; }, 1000);
      }
    });
  });

  // Restore in new window
  sessionsList.querySelectorAll(".restore-new-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
      btn.textContent = "...";
      const result = await chrome.runtime.sendMessage({
        type: "restore-session",
        sessionId: btn.dataset.id,
        inNewWindow: true
      });
      if (result?.success) {
        btn.textContent = "Done!";
        setTimeout(() => { btn.textContent = "New Win"; }, 1000);
        trackCoreFeatureUse();
      } else {
        btn.textContent = "Error";
        setTimeout(() => { btn.textContent = "New Win"; }, 1000);
      }
    });
  });

  // Delete session
  sessionsList.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({
        type: "delete-session",
        sessionId: btn.dataset.id
      });
      loadSessions();
    });
  });
}

// ============================================================
// CURRENT TABS TAB
// ============================================================

async function loadCurrentTabs() {
  const response = await chrome.runtime.sendMessage({ type: "get-current-tabs" });
  renderCurrentTabs(response?.windows || []);
}

function renderCurrentTabs(windows) {
  if (!windows || windows.length === 0) {
    currentWindows.innerHTML = '<div class="empty-state">No windows found</div>';
    return;
  }

  currentWindows.innerHTML = windows.map((win, i) => {
    const tabItems = (win.tabs || []).map(tab => {
      const favicon = tab.favIconUrl && !tab.favIconUrl.startsWith("chrome://")
        ? `<div class="current-tab-favicon"><img src="${escapeAttr(tab.favIconUrl)}" onerror="this.style.display='none'"></div>`
        : `<div class="current-tab-favicon"></div>`;

      let hostname = "";
      try { hostname = new URL(tab.url).hostname; } catch {}

      return `<div class="current-tab-item">
        ${favicon}
        <span class="current-tab-title" title="${escapeAttr(tab.title)}">${escapeHtml(tab.title || "Untitled")}</span>
        <span class="current-tab-url" title="${escapeAttr(tab.url)}">${escapeHtml(hostname)}</span>
      </div>`;
    }).join("");

    return `<div class="window-group">
      <div class="window-group-header">
        Window ${i + 1}
        <span class="tab-count-badge">${win.tabs.length} tabs</span>
      </div>
      ${tabItems}
    </div>`;
  }).join("");
}

// ============================================================
// SETTINGS TAB
// ============================================================

async function loadSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  if (settings) {
    autoSaveToggle.checked = settings.autoSave || false;
    if (settings.autoSaveInterval) {
      autoSaveInterval.value = String(settings.autoSaveInterval);
    }
    if (settings.maxSessions !== undefined) {
      maxSessionsSelect.value = String(settings.maxSessions);
    }
  }
}

async function saveSettings() {
  const settings = {
    autoSave: autoSaveToggle.checked,
    autoSaveInterval: parseInt(autoSaveInterval.value),
    maxSessions: parseInt(maxSessionsSelect.value)
  };
  await chrome.runtime.sendMessage({ type: "update-settings", settings });
}

// ============================================================
// EVENT LISTENERS
// ============================================================

function setupListeners() {
  // Save session — show name input
  saveSessionBtn.addEventListener("click", () => {
    // Freemium gate: check session count
    checkSessionLimitThen(() => {
      saveNameRow.classList.remove("hidden");
      saveSessionBtn.classList.add("hidden");
      saveNameInput.focus();
    });
  });

  // Confirm save
  saveNameConfirm.addEventListener("click", async () => {
    const name = saveNameInput.value.trim() || undefined;
    saveNameConfirm.textContent = "Saving...";
    saveNameConfirm.disabled = true;

    const result = await chrome.runtime.sendMessage({ type: "save-session", name });
    if (result?.success) {
      saveNameInput.value = "";
      saveNameRow.classList.add("hidden");
      saveSessionBtn.classList.remove("hidden");
      loadSessions();
      trackCoreFeatureUse();
    }
    saveNameConfirm.textContent = "Save";
    saveNameConfirm.disabled = false;
  });

  // Cancel save
  saveNameCancel.addEventListener("click", () => {
    saveNameRow.classList.add("hidden");
    saveSessionBtn.classList.remove("hidden");
    saveNameInput.value = "";
  });

  // Enter key in name input
  saveNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveNameConfirm.click();
    if (e.key === "Escape") saveNameCancel.click();
  });

  // Save as Session (from Current tab)
  saveCurrentBtn.addEventListener("click", () => {
    checkSessionLimitThen(async () => {
      saveCurrentBtn.textContent = "Saving...";
      saveCurrentBtn.disabled = true;
      const result = await chrome.runtime.sendMessage({ type: "save-session" });
      if (result?.success) {
        saveCurrentBtn.textContent = "Saved!";
        setTimeout(() => {
          saveCurrentBtn.textContent = "Save as Session";
          saveCurrentBtn.disabled = false;
        }, 1000);
        trackCoreFeatureUse();
        // Switch to sessions tab to show the new session
        document.querySelector('.tab[data-tab="sessions"]').click();
      } else {
        saveCurrentBtn.textContent = "Save as Session";
        saveCurrentBtn.disabled = false;
      }
    });
  });

  // Auto-save toggle
  autoSaveToggle.addEventListener("change", () => {
    if (autoSaveToggle.checked && !isPaid) {
      autoSaveToggle.checked = false;
      shakeBanner();
      trackPaywallHit();
      return;
    }
    saveSettings();
  });

  // Auto-save interval
  autoSaveInterval.addEventListener("change", () => {
    if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
    saveSettings();
  });

  // Max sessions
  maxSessionsSelect.addEventListener("change", () => {
    saveSettings();
  });

  // Export
  exportBtn.addEventListener("click", async () => {
    const data = await chrome.storage.local.get(["sessions", "autoSaves", "settings"]);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tab-sessions-export.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Upgrade
  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// ============================================================
// FREEMIUM GATING
// ============================================================

async function checkSessionLimitThen(callback) {
  if (isPaid) { callback(); return; }

  const response = await chrome.runtime.sendMessage({ type: "get-sessions" });
  const sessions = response?.sessions || [];

  if (sessions.length >= MAX_FREE_SESSIONS) {
    shakeBanner();
    trackPaywallHit();
    return;
  }

  callback();
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

// ============================================================
// HELPERS
// ============================================================

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML;
}

function escapeAttr(str) {
  return (str || "").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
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
