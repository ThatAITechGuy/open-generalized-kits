// Focus Timer — Popup Logic
// Tabs, timer display, stats, settings, blocked sites, freemium gating.

const extpay = ExtPay('focus-timer-blocker');

// --- State ---
let isPaid = false;
let timerInterval = null;
let currentState = "IDLE";
let selectedFocusDuration = 25;

// --- Free tier limits ---
const FREE_FOCUS_DURATION = 25;
const FREE_MAX_BLOCKED_SITES = 3;

// --- DOM Refs ---
const modeIndicator = document.getElementById("mode-indicator");
const timerTime = document.getElementById("timer-time");
const sessionCounter = document.getElementById("session-counter");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const resetBtn = document.getElementById("reset-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// Stats
const statToday = document.getElementById("stat-today");
const statStreak = document.getElementById("stat-streak");
const statSessions = document.getElementById("stat-sessions");
const chartBars = document.getElementById("chart-bars");
const statsLocked = document.getElementById("stats-locked");

// Settings
const focusDurationOptions = document.getElementById("focus-duration-options");
const breakDurationOptions = document.getElementById("break-duration-options");
const notifyToggle = document.getElementById("notify-toggle");
const blockedSiteInput = document.getElementById("blocked-site-input");
const addSiteBtn = document.getElementById("add-site-btn");
const blockedSitesList = document.getElementById("blocked-sites-list");
const blockedSitesCount = document.getElementById("blocked-sites-count");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  setupTimerControls();
  setupQuickDurations();
  setupSettings();
  setupBlockedSites();

  // Initial load
  await refreshTimerState();
  startPolling();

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

      // Refresh data when switching tabs
      if (tab.dataset.tab === "stats") loadStats();
      if (tab.dataset.tab === "settings") loadSettings();
    });
  });
}

// --- Timer Controls ---

function setupTimerControls() {
  startBtn.addEventListener("click", async () => {
    if (currentState === "IDLE") {
      await chrome.runtime.sendMessage({
        type: "start-timer"
      });
      trackCoreFeatureUse();
      await refreshTimerState();
    }
  });

  pauseBtn.addEventListener("click", async () => {
    if (currentState === "FOCUS" || currentState === "BREAK") {
      await chrome.runtime.sendMessage({ type: "pause-timer" });
      await refreshTimerState();
    }
  });

  resetBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "reset-timer" });
    await refreshTimerState();
  });
}

// --- Quick Duration Buttons ---

function setupQuickDurations() {
  document.querySelectorAll(".duration-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const minutes = parseInt(btn.dataset.minutes);

      // Freemium gate: only 25 min free
      if (minutes !== FREE_FOCUS_DURATION && !isPaid) {
        showUpgradeShake();
        trackPaywallHit();
        return;
      }

      selectedFocusDuration = minutes;

      // Update visual
      document.querySelectorAll(".duration-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      // Save setting
      chrome.runtime.sendMessage({
        type: "update-settings",
        settings: { focusDuration: minutes }
      });

      // Update timer display if idle
      if (currentState === "IDLE") {
        timerTime.textContent = formatTime(minutes * 60 * 1000);
      }
    });
  });
}

// --- Timer Polling ---

function startPolling() {
  // Poll every second for timer updates
  timerInterval = setInterval(refreshTimerState, 1000);
}

async function refreshTimerState() {
  try {
    const state = await chrome.runtime.sendMessage({ type: "get-timer-state" });
    if (!state) return;

    currentState = state.state;

    updateModeIndicator(state.state);
    updateTimerDisplay(state);
    updateControlButtons(state.state);
    sessionCounter.textContent = `Session ${state.sessionCount} today`;
  } catch (e) {
    // Background may not be ready yet
  }
}

function updateModeIndicator(state) {
  modeIndicator.classList.remove("focus", "break");

  switch (state) {
    case "FOCUS":
      modeIndicator.textContent = "FOCUSING";
      modeIndicator.classList.add("focus");
      break;
    case "BREAK":
      modeIndicator.textContent = "ON BREAK";
      modeIndicator.classList.add("break");
      break;
    default:
      modeIndicator.textContent = "READY";
      break;
  }
}

function updateTimerDisplay(state) {
  timerTime.classList.remove("focus", "break");

  if (state.state === "FOCUS") {
    timerTime.textContent = formatTime(state.remaining);
    timerTime.classList.add("focus");
  } else if (state.state === "BREAK") {
    timerTime.textContent = formatTime(state.remaining);
    timerTime.classList.add("break");
  } else {
    timerTime.textContent = formatTime(state.focusDuration * 60 * 1000);
  }
}

function updateControlButtons(state) {
  if (state === "FOCUS" || state === "BREAK") {
    startBtn.disabled = true;
    startBtn.textContent = state === "FOCUS" ? "Focusing..." : "On Break...";
    pauseBtn.disabled = false;
    resetBtn.disabled = false;
  } else {
    startBtn.disabled = false;
    startBtn.textContent = "Start Focus";
    pauseBtn.disabled = true;
    resetBtn.disabled = false;
  }
}

// --- Stats ---

async function loadStats() {
  try {
    const stats = await chrome.runtime.sendMessage({ type: "get-stats" });
    if (!stats) return;

    statToday.textContent = `${stats.todayMinutes} min`;
    statStreak.textContent = `${stats.streak} day${stats.streak !== 1 ? "s" : ""}`;
    statSessions.textContent = stats.totalSessions;

    renderWeeklyChart(stats.weeklyData);

    // Show locked overlay for non-paid users (they can still see basic stats)
    if (!isPaid) {
      statsLocked.classList.remove("hidden");
    } else {
      statsLocked.classList.add("hidden");
    }
  } catch (e) {
    // Stats not available
  }
}

function renderWeeklyChart(weeklyData) {
  if (!weeklyData || weeklyData.length === 0) {
    chartBars.innerHTML = '<div style="text-align:center;color:#ccc;font-size:11px;padding:30px 0;">No data yet</div>';
    return;
  }

  const maxMinutes = Math.max(...weeklyData.map(d => d.minutes), 1);
  const todayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];

  chartBars.innerHTML = weeklyData.map((d, i) => {
    const heightPercent = Math.max(2, (d.minutes / maxMinutes) * 100);
    const isToday = i === weeklyData.length - 1;
    const hasData = d.minutes > 0;

    return `<div class="chart-col">
      <span class="chart-minutes">${d.minutes > 0 ? d.minutes + "m" : ""}</span>
      <div class="chart-bar${hasData ? " has-data" : ""}${isToday ? " today" : ""}" style="height: ${heightPercent}%"></div>
      <span class="chart-day${isToday ? " today" : ""}">${d.day}</span>
    </div>`;
  }).join("");
}

// --- Settings ---

async function setupSettings() {
  await loadSettings();

  // Focus duration options
  focusDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const value = parseInt(btn.dataset.value);

      if (value !== FREE_FOCUS_DURATION && !isPaid) {
        showUpgradeShake();
        trackPaywallHit();
        return;
      }

      focusDurationOptions.querySelectorAll(".setting-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      saveSettings();
    });
  });

  // Break duration options
  breakDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const value = parseInt(btn.dataset.value);

      if (value !== 5 && !isPaid) {
        showUpgradeShake();
        trackPaywallHit();
        return;
      }

      breakDurationOptions.querySelectorAll(".setting-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      saveSettings();
    });
  });

  // Notification toggle
  notifyToggle.addEventListener("change", saveSettings);
}

async function loadSettings() {
  try {
    const settings = await chrome.runtime.sendMessage({ type: "get-settings" });
    if (!settings) return;

    // Focus duration
    focusDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
      btn.classList.remove("active");
      if (parseInt(btn.dataset.value) === settings.focusDuration) {
        btn.classList.add("active");
      }
    });

    // Break duration
    breakDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
      btn.classList.remove("active");
      if (parseInt(btn.dataset.value) === settings.breakDuration) {
        btn.classList.add("active");
      }
    });

    // Quick duration selector sync
    document.querySelectorAll(".duration-btn").forEach(btn => {
      btn.classList.remove("active");
      if (parseInt(btn.dataset.minutes) === settings.focusDuration) {
        btn.classList.add("active");
      }
    });

    selectedFocusDuration = settings.focusDuration;

    // Notifications
    notifyToggle.checked = settings.notifyEnabled;

    // Blocked sites
    renderBlockedSites(settings.blockedSites || []);

    // Apply freemium locks
    applyFreemiumLocks(settings);
  } catch (e) {
    // Settings not available yet
  }
}

function applyFreemiumLocks(settings) {
  if (isPaid) {
    // Unlock everything
    document.querySelectorAll(".locked").forEach(el => el.classList.remove("locked"));
    return;
  }

  // Lock non-free focus durations
  focusDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
    const val = parseInt(btn.dataset.value);
    if (val !== FREE_FOCUS_DURATION) {
      btn.classList.add("locked");
    } else {
      btn.classList.remove("locked");
    }
  });

  // Lock non-free break durations
  breakDurationOptions.querySelectorAll(".setting-btn").forEach(btn => {
    const val = parseInt(btn.dataset.value);
    if (val !== 5) {
      btn.classList.add("locked");
    } else {
      btn.classList.remove("locked");
    }
  });

  // Lock non-free quick duration buttons
  document.querySelectorAll(".duration-btn").forEach(btn => {
    const val = parseInt(btn.dataset.minutes);
    if (val !== FREE_FOCUS_DURATION) {
      btn.classList.add("locked");
    } else {
      btn.classList.remove("locked");
    }
  });
}

async function saveSettings() {
  const focusDuration = getActiveValue(focusDurationOptions) || 25;
  const breakDuration = getActiveValue(breakDurationOptions) || 5;
  const notifyEnabled = notifyToggle.checked;

  await chrome.runtime.sendMessage({
    type: "update-settings",
    settings: { focusDuration, breakDuration, notifyEnabled }
  });

  selectedFocusDuration = focusDuration;

  // Sync quick duration display
  document.querySelectorAll(".duration-btn").forEach(btn => {
    btn.classList.remove("active");
    if (parseInt(btn.dataset.minutes) === focusDuration) {
      btn.classList.add("active");
    }
  });
}

function getActiveValue(container) {
  const active = container.querySelector(".setting-btn.active");
  return active ? parseInt(active.dataset.value) : null;
}

// --- Blocked Sites ---

function setupBlockedSites() {
  addSiteBtn.addEventListener("click", addBlockedSite);

  blockedSiteInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addBlockedSite();
  });
}

async function addBlockedSite() {
  const url = blockedSiteInput.value.trim();
  if (!url) return;

  // Free tier: max 3 sites
  const currentItems = blockedSitesList.querySelectorAll(".blocked-site-item");
  if (currentItems.length >= FREE_MAX_BLOCKED_SITES && !isPaid) {
    showUpgradeShake();
    trackPaywallHit();
    blockedSiteInput.value = "";
    return;
  }

  const result = await chrome.runtime.sendMessage({ type: "add-blocked-site", url });

  if (result && result.success) {
    renderBlockedSites(result.blockedSites);
    blockedSiteInput.value = "";
  } else if (result && result.reason === "duplicate") {
    blockedSiteInput.value = "";
  }
}

async function removeBlockedSite(domain) {
  const result = await chrome.runtime.sendMessage({ type: "remove-blocked-site", url: domain });
  if (result && result.success) {
    renderBlockedSites(result.blockedSites);
  }
}

function renderBlockedSites(sites) {
  if (!sites || sites.length === 0) {
    blockedSitesList.innerHTML = "";
    blockedSitesCount.textContent = "";
    return;
  }

  const limit = isPaid ? sites.length : FREE_MAX_BLOCKED_SITES;
  blockedSitesCount.textContent = isPaid
    ? `${sites.length} site${sites.length !== 1 ? "s" : ""} blocked`
    : `${sites.length}/${FREE_MAX_BLOCKED_SITES} sites (free tier)`;

  blockedSitesList.innerHTML = sites.map(domain =>
    `<li class="blocked-site-item">
      <span class="site-domain">${escapeHtml(domain)}</span>
      <button class="remove-site" data-domain="${escapeHtml(domain)}">&times;</button>
    </li>`
  ).join("");

  // Attach remove handlers
  blockedSitesList.querySelectorAll(".remove-site").forEach(btn => {
    btn.addEventListener("click", () => {
      removeBlockedSite(btn.dataset.domain);
    });
  });
}

// --- Upgrade ---

upgradeBtn?.addEventListener("click", () => {
  extpay.openPaymentPage();
});

function showUpgradeShake() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

// --- Helpers ---

function formatTime(ms) {
  if (!ms || ms <= 0) return "00:00";
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// --- Cleanup ---

window.addEventListener("unload", () => {
  if (timerInterval) clearInterval(timerInterval);
});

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
