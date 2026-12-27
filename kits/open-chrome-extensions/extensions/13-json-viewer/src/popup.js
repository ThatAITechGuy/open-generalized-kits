// JSON Viewer & Formatter — Popup Logic
// Format/minify JSON, settings management, freemium model.

const extpay = ExtPay('json-viewer-pro');

// --- State ---

let isPaid = false;
let settings = {
  theme: 'light',
  expandDepth: 2,
  fontSize: 13,
  autoDetect: true
};

// --- DOM Refs ---

const jsonInput = document.getElementById('json-input');
const formatBtn = document.getElementById('format-btn');
const minifyBtn = document.getElementById('minify-btn');
const clearBtn = document.getElementById('clear-btn');
const errorMsg = document.getElementById('error-msg');
const outputWrap = document.getElementById('output-wrap');
const outputStats = document.getElementById('output-stats');
const copyOutputBtn = document.getElementById('copy-output-btn');
const jsonOutput = document.getElementById('json-output');
const upgradeBanner = document.getElementById('upgrade-banner');
const upgradeBtn = document.getElementById('upgrade-btn');

// Settings
const settingTheme = document.getElementById('setting-theme');
const settingDepth = document.getElementById('setting-depth');
const settingFontSize = document.getElementById('setting-fontsize');
const settingAutoDetect = document.getElementById('setting-autodetect');
const saveSettingsBtn = document.getElementById('save-settings-btn');

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadSettings();
  setupTabs();
  setupFormatTab();
  setupSettingsTab();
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

async function loadSettings() {
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'get-settings' });
    if (resp && resp.settings) {
      settings = resp.settings;
    }
  } catch { /* use defaults */ }

  // Populate settings UI
  settingTheme.value = settings.theme || 'light';
  settingDepth.value = String(settings.expandDepth || 2);
  settingFontSize.value = String(settings.fontSize || 13);
  settingAutoDetect.checked = settings.autoDetect !== false;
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

// --- Format Tab ---

function setupFormatTab() {
  formatBtn.addEventListener('click', () => {
    formatJSON();
  });

  minifyBtn.addEventListener('click', () => {
    minifyJSON();
  });

  clearBtn.addEventListener('click', () => {
    jsonInput.value = '';
    errorMsg.classList.add('hidden');
    outputWrap.classList.add('hidden');
    jsonOutput.textContent = '';
    outputStats.textContent = '';
    jsonInput.focus();
  });

  copyOutputBtn.addEventListener('click', async () => {
    const text = jsonOutput.textContent;
    if (!text) return;
    await navigator.clipboard.writeText(text);
    copyOutputBtn.textContent = 'Copied!';
    setTimeout(() => { copyOutputBtn.textContent = 'Copy'; }, 1500);
  });
}

function formatJSON() {
  const input = jsonInput.value.trim();
  if (!input) {
    jsonInput.focus();
    return;
  }

  try {
    const parsed = JSON.parse(input);
    const formatted = JSON.stringify(parsed, null, 2);
    showOutput(formatted, parsed);
    errorMsg.classList.add('hidden');
    trackCoreFeatureUse();
  } catch (e) {
    showError(e.message);
    outputWrap.classList.add('hidden');
  }
}

function minifyJSON() {
  const input = jsonInput.value.trim();
  if (!input) {
    jsonInput.focus();
    return;
  }

  try {
    const parsed = JSON.parse(input);
    const minified = JSON.stringify(parsed);
    showOutput(minified, parsed);
    errorMsg.classList.add('hidden');
    trackCoreFeatureUse();
  } catch (e) {
    showError(e.message);
    outputWrap.classList.add('hidden');
  }
}

function showOutput(text, parsed) {
  outputWrap.classList.remove('hidden');

  // Syntax highlighted output
  jsonOutput.innerHTML = syntaxHighlight(text);

  // Stats
  const bytes = new Blob([text]).size;
  const sizeStr = bytes > 1024
    ? (bytes / 1024).toFixed(1) + ' KB'
    : bytes + ' B';

  const itemInfo = Array.isArray(parsed)
    ? parsed.length + ' items'
    : typeof parsed === 'object' && parsed !== null
      ? Object.keys(parsed).length + ' keys'
      : typeof parsed;

  outputStats.textContent = `${sizeStr} | ${itemInfo}`;
}

function syntaxHighlight(json) {
  // Replace special HTML chars
  let str = json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Apply syntax highlighting via regex
  return str.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'jv-s-number';
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = 'jv-s-key';
          // Remove the colon from the key match, add it back as punctuation
          return '<span class="' + cls + '">' + match.slice(0, -1) + '</span><span class="jv-s-punctuation">:</span>';
        } else {
          cls = 'jv-s-string';
        }
      } else if (/true|false/.test(match)) {
        cls = 'jv-s-boolean';
      } else if (/null/.test(match)) {
        cls = 'jv-s-null';
      }
      return '<span class="' + cls + '">' + match + '</span>';
    }
  );
}

function showError(message) {
  errorMsg.textContent = 'Parse Error: ' + message;
  errorMsg.classList.remove('hidden');
}

// --- Settings Tab ---

function setupSettingsTab() {
  saveSettingsBtn.addEventListener('click', async () => {
    const newTheme = settingTheme.value;
    const newDepth = parseInt(settingDepth.value, 10);
    const newFontSize = parseInt(settingFontSize.value, 10);
    const newAutoDetect = settingAutoDetect.checked;

    // Freemium checks
    if (!isPaid) {
      if (newTheme === 'dark') {
        shakeBanner();
        trackPaywallHit();
        settingTheme.value = settings.theme || 'light';
        return;
      }
      if (newDepth > 3) {
        shakeBanner();
        trackPaywallHit();
        settingDepth.value = String(settings.expandDepth || 2);
        return;
      }
    }

    const updated = {
      theme: newTheme,
      expandDepth: newDepth,
      fontSize: newFontSize,
      autoDetect: newAutoDetect
    };

    try {
      await chrome.runtime.sendMessage({ type: 'update-settings', settings: updated });
      settings = updated;
      saveSettingsBtn.textContent = 'Saved!';
      setTimeout(() => { saveSettingsBtn.textContent = 'Save Settings'; }, 1500);
    } catch {
      saveSettingsBtn.textContent = 'Error';
      setTimeout(() => { saveSettingsBtn.textContent = 'Save Settings'; }, 1500);
    }
  });
}

// --- Freemium Helpers ---

function shakeBanner() {
  upgradeBanner.classList.remove('hidden');
  upgradeBanner.classList.add('shake');
  setTimeout(() => upgradeBanner.classList.remove('shake'), 500);
}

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