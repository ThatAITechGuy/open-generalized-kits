// Readability Mode — Popup Logic
// Tabs, settings, reader toggle, stats display.

const extpay = ExtPay('readability-mode-pro');

// --- State ---
let isPaid = false;
let currentSettings = {
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.6,
  maxWidth: 700,
  theme: 'light',
  autoEnable: false
};

// --- DOM Refs ---
const toggleBtn = document.getElementById('toggle-reader-btn');
const toggleBtnText = document.getElementById('toggle-btn-text');
const pageTitle = document.getElementById('page-title');
const pageUrl = document.getElementById('page-url');
const upgradeBanner = document.getElementById('upgrade-banner');
const upgradeBtn = document.getElementById('upgrade-btn');

// Settings
const fontFamilySelect = document.getElementById('font-family');
const fontSizeSlider = document.getElementById('font-size');
const fontSizeValue = document.getElementById('font-size-value');
const lineHeightSlider = document.getElementById('line-height');
const lineHeightValue = document.getElementById('line-height-value');
const maxWidthSlider = document.getElementById('max-width');
const maxWidthValue = document.getElementById('max-width-value');
const autoEnableCheckbox = document.getElementById('auto-enable');
const themeButtons = document.querySelectorAll('.theme-btn');

// Premium badges
const fontPremium = document.getElementById('font-premium');
const themePremium = document.getElementById('theme-premium');
const autoPremium = document.getElementById('auto-premium');

// Stats
const statToday = document.getElementById('stat-today');
const statTotal = document.getElementById('stat-total');
const statTime = document.getElementById('stat-time');

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadSettings();
  await loadPageInfo();
  await loadStats();
  await checkReaderStatus();
  setupTabs();
  setupSettingsListeners();
  applyPremiumGates();
}

async function checkPaymentStatus() {
  try {
    const user = await extpay.getUser();
    isPaid = user.paid;
  } catch {
    isPaid = false;
  }
  if (!isPaid) {
    upgradeBanner.classList.remove('hidden');
  } else {
    upgradeBanner.classList.add('hidden');
  }
}

// --- Tabs ---

function setupTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    });
  });
}

// --- Premium Gates ---

function applyPremiumGates() {
  if (isPaid) {
    fontPremium.classList.add('hidden');
    themePremium.classList.add('hidden');
    autoPremium.classList.add('hidden');
    return;
  }

  // Show premium badges
  fontPremium.classList.remove('hidden');
  themePremium.classList.remove('hidden');
  autoPremium.classList.remove('hidden');

  // Lock font family to serif
  fontFamilySelect.disabled = true;
  fontFamilySelect.value = 'serif';

  // Lock theme to light
  themeButtons.forEach(btn => {
    if (btn.dataset.theme !== 'light') {
      btn.classList.add('locked');
    }
  });

  // Lock auto-enable
  autoEnableCheckbox.disabled = true;
  autoEnableCheckbox.checked = false;
}

function shakeBanner() {
  upgradeBanner.classList.remove('hidden');
  upgradeBanner.classList.add('shake');
  setTimeout(() => upgradeBanner.classList.remove('shake'), 500);
}

// --- Load Settings ---

async function loadSettings() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'get-settings' });
    if (response && response.settings) {
      currentSettings = { ...currentSettings, ...response.settings };
    }
  } catch { /* use defaults */ }

  // Apply to UI
  fontFamilySelect.value = currentSettings.fontFamily;
  fontSizeSlider.value = currentSettings.fontSize;
  fontSizeValue.textContent = currentSettings.fontSize + 'px';
  lineHeightSlider.value = currentSettings.lineHeight;
  lineHeightValue.textContent = currentSettings.lineHeight;
  maxWidthSlider.value = currentSettings.maxWidth;
  maxWidthValue.textContent = currentSettings.maxWidth + 'px';
  autoEnableCheckbox.checked = currentSettings.autoEnable || false;

  // Theme buttons
  themeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === currentSettings.theme);
  });
}

// --- Load Page Info ---

async function loadPageInfo() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      pageTitle.textContent = tab.title || 'Unknown Page';
      pageTitle.title = tab.title || '';
      const url = tab.url || '';
      try {
        const u = new URL(url);
        pageUrl.textContent = u.hostname + (u.pathname.length > 30 ? u.pathname.substring(0, 30) + '...' : u.pathname);
      } catch {
        pageUrl.textContent = url.substring(0, 40);
      }
    }
  } catch { /* not critical */ }
}

// --- Load Stats ---

async function loadStats() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'get-stats' });
    if (response && response.stats) {
      statToday.textContent = response.stats.todayPages;
      statTotal.textContent = response.stats.totalPages;
      const mins = response.stats.totalTimeSaved || 0;
      if (mins >= 60) {
        statTime.textContent = Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm';
      } else {
        statTime.textContent = mins + 'm';
      }
    }
  } catch { /* not critical */ }

  // Lock stats display for free users
  if (!isPaid) {
    statToday.parentElement.classList.add('stat-free');
    statTotal.parentElement.classList.add('stat-locked');
    statTime.parentElement.classList.add('stat-locked');
  }
}

// --- Check Reader Status ---

async function checkReaderStatus() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return;

    const response = await chrome.tabs.sendMessage(tab.id, { type: 'get-reader-status' });
    if (response && response.active) {
      toggleBtnText.textContent = 'Disable Reader Mode';
      toggleBtn.classList.add('active-reader');
    }
  } catch {
    // Content script not injected yet — that's fine
  }
}

// --- Settings Listeners ---

function setupSettingsListeners() {
  fontFamilySelect.addEventListener('change', () => {
    if (!isPaid && fontFamilySelect.value !== 'serif') {
      fontFamilySelect.value = 'serif';
      shakeBanner();
      trackPaywallHit();
      return;
    }
    currentSettings.fontFamily = fontFamilySelect.value;
    saveAndApplySettings();
  });

  fontSizeSlider.addEventListener('input', () => {
    const val = parseInt(fontSizeSlider.value);
    fontSizeValue.textContent = val + 'px';
    currentSettings.fontSize = val;
    saveAndApplySettings();
  });

  lineHeightSlider.addEventListener('input', () => {
    const val = parseFloat(lineHeightSlider.value);
    lineHeightValue.textContent = val.toFixed(1);
    currentSettings.lineHeight = val;
    saveAndApplySettings();
  });

  maxWidthSlider.addEventListener('input', () => {
    const val = parseInt(maxWidthSlider.value);
    maxWidthValue.textContent = val + 'px';
    currentSettings.maxWidth = val;
    saveAndApplySettings();
  });

  themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      if (!isPaid && btn.dataset.theme !== 'light') {
        shakeBanner();
        trackPaywallHit();
        return;
      }
      themeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSettings.theme = btn.dataset.theme;
      saveAndApplySettings();
    });
  });

  autoEnableCheckbox.addEventListener('change', () => {
    if (!isPaid) {
      autoEnableCheckbox.checked = false;
      shakeBanner();
      trackPaywallHit();
      return;
    }
    currentSettings.autoEnable = autoEnableCheckbox.checked;
    saveAndApplySettings();
  });
}

async function saveAndApplySettings() {
  // Save to storage
  await chrome.runtime.sendMessage({ type: 'update-settings', settings: currentSettings });

  // Apply to active tab if reader is open
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'update-reader-settings',
        settings: currentSettings
      });
    }
  } catch { /* content script may not be injected */ }
}

// --- Toggle Reader ---

toggleBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  // Check for restricted pages
  if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('about:')) {
    toggleBtnText.textContent = 'Cannot use on this page';
    setTimeout(() => { toggleBtnText.textContent = 'Enable Reader Mode'; }, 2000);
    return;
  }

  try {
    // Inject content script + CSS
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ['src/content.css']
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['src/content.js']
    });
  } catch (e) {
    // May already be injected
  }

  // Small delay to ensure script is ready
  setTimeout(async () => {
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'toggle-reader' });
      if (response && response.active === false) {
        // Reader was closed (it was open before toggle)
        toggleBtnText.textContent = 'Enable Reader Mode';
        toggleBtn.classList.remove('active-reader');
      } else {
        // Reader was opened
        toggleBtnText.textContent = 'Disable Reader Mode';
        toggleBtn.classList.add('active-reader');
        trackCoreFeatureUse();
        // Refresh stats
        loadStats();
      }
    } catch {
      toggleBtnText.textContent = 'Error — try refreshing page';
      setTimeout(() => { toggleBtnText.textContent = 'Enable Reader Mode'; }, 2000);
    }
  }, 150);
});

// --- Upgrade ---

upgradeBtn.addEventListener('click', () => {
  extpay.openPaymentPage();
});

// --- Dark Mode Toggle ---
const darkToggle = document.getElementById('dark-toggle');
if (darkToggle) {
  chrome.storage.local.get('darkMode', ({ darkMode }) => {
    if (darkMode) document.body.classList.add('dark-mode');
  });
  darkToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    chrome.storage.local.set({ darkMode: document.body.classList.contains('dark-mode') });
  });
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
