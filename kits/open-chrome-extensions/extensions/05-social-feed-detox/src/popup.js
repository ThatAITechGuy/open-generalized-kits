// Social Feed Detox — Popup Logic
// Platform toggles, schedule management, stats display.

const extpay = ExtPay('social-feed-detox');

// --- Constants ---

const FREE_PLATFORMS = ["youtube", "twitter"];
const ALL_PLATFORMS = ["youtube", "twitter", "facebook", "reddit", "instagram", "linkedin"];

// --- State ---

let isPaid = false;

// --- DOM Refs ---

const statusPill = document.getElementById("status-pill");
const statusText = statusPill.querySelector(".status-text");
const platformList = document.getElementById("platform-list");
const scheduleSection = document.getElementById("schedule-section");
const scheduleCard = document.getElementById("schedule-card");
const scheduleEnabled = document.getElementById("schedule-enabled");
const scheduleDetails = document.getElementById("schedule-details");
const scheduleStart = document.getElementById("schedule-start");
const scheduleEnd = document.getElementById("schedule-end");
const scheduleDays = document.getElementById("schedule-days");
const statsSection = document.getElementById("stats-section");
const statTimeSaved = document.getElementById("stat-time-saved");
const statPagesCleaned = document.getElementById("stat-pages-cleaned");
const statTotalTime = document.getElementById("stat-total-time");
const statStreak = document.getElementById("stat-streak");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadState();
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
  applyFreemiumLocks();
}

function applyFreemiumLocks() {
  if (isPaid) {
    upgradeBanner.classList.add("hidden");
    return;
  }

  // Show upgrade banner
  upgradeBanner.classList.remove("hidden");

  // Lock premium platform rows
  document.querySelectorAll(".premium-row").forEach(row => {
    row.classList.add("locked");
  });

  // Lock schedule section
  scheduleCard.style.pointerEvents = "none";
  scheduleCard.style.opacity = "0.5";

  // Lock stats
  document.querySelector(".stats-grid").classList.add("locked");
}

// --- Load State ---

async function loadState() {
  try {
    const response = await chrome.runtime.sendMessage({ type: "get-detox-state" });
    if (!response) return;

    const { platforms, schedule, stats, isDetoxTime } = response;

    // Update status pill
    updateStatusPill(isDetoxTime);

    // Set platform toggles
    if (platforms) {
      ALL_PLATFORMS.forEach(platform => {
        const toggle = document.getElementById(`toggle-${platform}`);
        if (toggle) {
          toggle.checked = platforms[platform] !== false; // Default true
        }
      });
    }

    // Set schedule
    if (schedule) {
      scheduleEnabled.checked = !!schedule.enabled;
      toggleScheduleDetails(schedule.enabled);

      if (schedule.startTime) scheduleStart.value = schedule.startTime;
      if (schedule.endTime) scheduleEnd.value = schedule.endTime;

      if (schedule.days && Array.isArray(schedule.days)) {
        scheduleDays.querySelectorAll("input[type=checkbox]").forEach(cb => {
          cb.checked = schedule.days.includes(cb.value);
        });
      }
    } else {
      toggleScheduleDetails(false);
    }

    // Set stats
    if (stats && isPaid) {
      renderStats(stats);
    }
  } catch {
    // Background might not be ready
  }
}

function updateStatusPill(isActive) {
  if (isActive) {
    statusPill.classList.remove("inactive");
    statusText.textContent = "Active";
  } else {
    statusPill.classList.add("inactive");
    statusText.textContent = "Inactive";
  }
}

function toggleScheduleDetails(show) {
  if (show) {
    scheduleDetails.classList.remove("hidden");
  } else {
    scheduleDetails.classList.add("hidden");
  }
}

function renderStats(stats) {
  // Background returns { pagesClean, timeSaved } for today's stats
  const timeSavedToday = stats.timeSaved || 0;
  const pagesCleaned = stats.pagesClean || 0;

  // Estimate: each cleaned page saves ~5 minutes of scrolling
  const estimatedMinutes = pagesCleaned * 5;
  const displayMinutes = Math.max(timeSavedToday, estimatedMinutes);

  statTimeSaved.textContent = displayMinutes < 60
    ? `${displayMinutes} min`
    : `${(displayMinutes / 60).toFixed(1)} hr`;

  statPagesCleaned.textContent = pagesCleaned;

  // Total time: sum up estimate across stored days (simple approximation)
  const totalHours = Math.floor(displayMinutes / 6); // rough running total placeholder
  statTotalTime.textContent = totalHours < 1
    ? `${displayMinutes} min`
    : `${totalHours} hr`;

  statStreak.textContent = stats.streak || 0;
}

// --- Setup Listeners ---

function setupListeners() {
  // Platform toggles
  ALL_PLATFORMS.forEach(platform => {
    const toggle = document.getElementById(`toggle-${platform}`);
    if (!toggle) return;

    toggle.addEventListener("change", () => {
      // Free tier check
      if (!isPaid && !FREE_PLATFORMS.includes(platform)) {
        toggle.checked = false;
        shakeBanner();
        trackPaywallHit();
        return;
      }

      chrome.runtime.sendMessage({
        type: "update-platform",
        platform,
        enabled: toggle.checked
      });
      trackCoreFeatureUse();
    });
  });

  // Schedule enabled toggle
  scheduleEnabled.addEventListener("change", () => {
    if (!isPaid) {
      scheduleEnabled.checked = false;
      shakeBanner();
      trackPaywallHit();
      return;
    }

    toggleScheduleDetails(scheduleEnabled.checked);
    saveSchedule();
  });

  // Schedule time inputs
  scheduleStart.addEventListener("change", () => {
    if (isPaid) saveSchedule();
  });

  scheduleEnd.addEventListener("change", () => {
    if (isPaid) saveSchedule();
  });

  // Schedule day checkboxes
  scheduleDays.querySelectorAll("input[type=checkbox]").forEach(cb => {
    cb.addEventListener("change", () => {
      if (isPaid) saveSchedule();
    });
  });

  // Upgrade button
  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// --- Save Schedule ---

function saveSchedule() {
  const days = [];
  scheduleDays.querySelectorAll("input[type=checkbox]:checked").forEach(cb => {
    days.push(cb.value);
  });

  chrome.runtime.sendMessage({
    type: "update-schedule",
    enabled: scheduleEnabled.checked,
    days,
    startTime: scheduleStart.value,
    endTime: scheduleEnd.value
  });
}

// --- Helpers ---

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
