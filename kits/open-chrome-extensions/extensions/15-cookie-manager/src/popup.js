// Cookie & Storage Manager — Popup Logic
// Cookies tab, storage tab, search, modals, settings.

const extpay = ExtPay('cookie-manager-pro');

// --- State ---
let isPaid = false;
let currentTab = null;
let currentUrl = '';
let currentDomain = '';
let cookies = [];
let localStorageData = {};
let sessionStorageData = {};
let settings = { autoRefresh: false, showExpired: false };
let editingCookie = null;
let addStorageType = 'local'; // 'local' or 'session'

// --- DOM Refs ---
const currentDomainEl = document.getElementById('current-domain');
const storageDomainEl = document.getElementById('storage-domain');
const cookieCountEl = document.getElementById('cookie-count');
const localCountEl = document.getElementById('local-count');
const sessionCountEl = document.getElementById('session-count');
const cookieSearchEl = document.getElementById('cookie-search');
const storageSearchEl = document.getElementById('storage-search');
const cookiesListEl = document.getElementById('cookies-list');
const localStorageListEl = document.getElementById('local-storage-list');
const sessionStorageListEl = document.getElementById('session-storage-list');
const refreshCookiesBtn = document.getElementById('refresh-cookies-btn');
const deleteAllCookiesBtn = document.getElementById('delete-all-cookies-btn');
const exportCookiesBtn = document.getElementById('export-cookies-btn');
const addLocalBtn = document.getElementById('add-local-btn');
const addSessionBtn = document.getElementById('add-session-btn');
const autoRefreshCheck = document.getElementById('auto-refresh');
const showExpiredCheck = document.getElementById('show-expired');
const upgradeBanner = document.getElementById('upgrade-banner');
const upgradeBtn = document.getElementById('upgrade-btn');

// Modals
const addStorageModal = document.getElementById('add-storage-modal');
const modalTitle = document.getElementById('modal-title');
const modalKey = document.getElementById('modal-key');
const modalValue = document.getElementById('modal-value');
const modalSave = document.getElementById('modal-save');
const modalCancel = document.getElementById('modal-cancel');
const editCookieModal = document.getElementById('edit-cookie-modal');
const editCookieName = document.getElementById('edit-cookie-name');
const editCookieValue = document.getElementById('edit-cookie-value');
const editCookieSave = document.getElementById('edit-cookie-save');
const editCookieCancel = document.getElementById('edit-cookie-cancel');

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadSettings();
  await getCurrentTab();
  setupTabs();
  setupEventListeners();
  await loadCookies();
  await loadStorage();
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
  const response = await chrome.runtime.sendMessage({ type: 'get-cm-settings' });
  if (response && response.settings) {
    settings = response.settings;
    autoRefreshCheck.checked = settings.autoRefresh;
    showExpiredCheck.checked = settings.showExpired;
  }
}

async function getCurrentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    if (tab && tab.url) {
      const url = new URL(tab.url);
      currentUrl = tab.url;
      currentDomain = url.hostname;
      currentDomainEl.textContent = currentDomain;
      storageDomainEl.textContent = currentDomain;
    }
  } catch {
    currentDomainEl.textContent = 'N/A';
    storageDomainEl.textContent = 'N/A';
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

// --- Event Listeners ---

function setupEventListeners() {
  refreshCookiesBtn.addEventListener('click', loadCookies);

  deleteAllCookiesBtn.addEventListener('click', async () => {
    if (!confirm(`Delete all cookies for ${currentDomain}?`)) return;
    const response = await chrome.runtime.sendMessage({ type: 'delete-all-cookies', url: currentUrl });
    if (response.success) {
      await loadCookies();
    }
  });

  exportCookiesBtn.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    exportCookies();
  });

  cookieSearchEl.addEventListener('input', () => {
    if (!isPaid) {
      cookieSearchEl.value = '';
      shakeBanner();
      trackPaywallHit();
      return;
    }
    renderCookies();
  });

  storageSearchEl.addEventListener('input', () => {
    if (!isPaid) {
      storageSearchEl.value = '';
      shakeBanner();
      trackPaywallHit();
      return;
    }
    renderLocalStorage();
    renderSessionStorage();
  });

  addLocalBtn.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    addStorageType = 'local';
    modalTitle.textContent = 'Add localStorage Key';
    modalKey.value = '';
    modalValue.value = '';
    addStorageModal.classList.remove('hidden');
    modalKey.focus();
  });

  addSessionBtn.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    addStorageType = 'session';
    modalTitle.textContent = 'Add sessionStorage Key';
    modalKey.value = '';
    modalValue.value = '';
    addStorageModal.classList.remove('hidden');
    modalKey.focus();
  });

  modalSave.addEventListener('click', async () => {
    const key = modalKey.value.trim();
    const value = modalValue.value;
    if (!key) { modalKey.focus(); return; }
    await chrome.runtime.sendMessage({
      type: 'add-storage-key',
      tabId: currentTab.id,
      storageType: addStorageType,
      key,
      value
    });
    addStorageModal.classList.add('hidden');
    await loadStorage();
    trackCoreFeatureUse();
  });

  modalCancel.addEventListener('click', () => {
    addStorageModal.classList.add('hidden');
  });

  editCookieSave.addEventListener('click', async () => {
    if (!editingCookie) return;
    const newValue = editCookieValue.value;
    await chrome.runtime.sendMessage({
      type: 'edit-cookie',
      cookie: editingCookie,
      newValue
    });
    editCookieModal.classList.add('hidden');
    editingCookie = null;
    await loadCookies();
    trackCoreFeatureUse();
  });

  editCookieCancel.addEventListener('click', () => {
    editCookieModal.classList.add('hidden');
    editingCookie = null;
  });

  // Settings
  autoRefreshCheck.addEventListener('change', () => {
    settings.autoRefresh = autoRefreshCheck.checked;
    saveSettings();
  });

  showExpiredCheck.addEventListener('change', () => {
    settings.showExpired = showExpiredCheck.checked;
    saveSettings();
    renderCookies();
  });

  upgradeBtn?.addEventListener('click', () => {
    extpay.openPaymentPage();
  });
}

// --- Load Cookies ---

async function loadCookies() {
  if (!currentUrl || currentUrl.startsWith('chrome://') || currentUrl.startsWith('chrome-extension://')) {
    cookiesListEl.innerHTML = '<div class="items-empty">Cannot access cookies for this page.</div>';
    cookieCountEl.textContent = '0';
    return;
  }

  const response = await chrome.runtime.sendMessage({
    type: 'get-cookies',
    url: currentUrl,
    domain: currentDomain
  });

  cookies = response?.cookies || [];
  cookieCountEl.textContent = cookies.length;
  renderCookies();
}

// --- Render Cookies ---

function renderCookies() {
  const search = cookieSearchEl.value.toLowerCase();
  let filtered = cookies;

  if (search && isPaid) {
    filtered = cookies.filter(c =>
      c.name.toLowerCase().includes(search) ||
      c.value.toLowerCase().includes(search) ||
      c.domain.toLowerCase().includes(search)
    );
  }

  if (!settings.showExpired) {
    const now = Date.now() / 1000;
    filtered = filtered.filter(c => !c.expirationDate || c.expirationDate > now);
  }

  if (filtered.length === 0) {
    cookiesListEl.innerHTML = '<div class="items-empty">No cookies found.</div>';
    return;
  }

  cookiesListEl.innerHTML = filtered.map((cookie, i) => {
    const isSecure = cookie.secure;
    const isHttpOnly = cookie.httpOnly;
    const isSession = !cookie.expirationDate;
    const expiryStr = cookie.expirationDate
      ? new Date(cookie.expirationDate * 1000).toLocaleDateString()
      : 'Session';
    const truncValue = cookie.value.length > 40
      ? cookie.value.substring(0, 40) + '...'
      : cookie.value;

    return `<div class="item-card cookie-card" data-index="${i}">
      <div class="item-header">
        <span class="item-name">${escapeHtml(cookie.name)}</span>
        <div class="badges">
          ${isSecure ? '<span class="badge badge-secure">Secure</span>' : ''}
          ${isHttpOnly ? '<span class="badge badge-httponly">HttpOnly</span>' : ''}
          ${isSession ? '<span class="badge badge-session">Session</span>' : ''}
        </div>
      </div>
      <div class="item-value">${escapeHtml(truncValue)}</div>
      <div class="item-details hidden">
        <div class="detail-row"><span class="detail-label">Domain:</span> <span class="detail-value">${escapeHtml(cookie.domain)}</span></div>
        <div class="detail-row"><span class="detail-label">Path:</span> <span class="detail-value">${escapeHtml(cookie.path)}</span></div>
        <div class="detail-row"><span class="detail-label">Expires:</span> <span class="detail-value">${expiryStr}</span></div>
        <div class="detail-row"><span class="detail-label">SameSite:</span> <span class="detail-value">${cookie.sameSite || 'unspecified'}</span></div>
        <div class="detail-row"><span class="detail-label">Full Value:</span></div>
        <div class="detail-full-value">${escapeHtml(cookie.value)}</div>
      </div>
      <div class="item-actions">
        <button class="cookie-edit-btn" data-index="${i}">Edit</button>
        <button class="cookie-copy-btn" data-index="${i}">Copy</button>
        <button class="cookie-delete-btn" data-index="${i}">Delete</button>
      </div>
    </div>`;
  }).join('');

  attachCookieListeners();
}

function attachCookieListeners() {
  // Expand/collapse
  cookiesListEl.querySelectorAll('.cookie-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.item-actions')) return;
      const details = card.querySelector('.item-details');
      details.classList.toggle('hidden');
    });
  });

  // Edit
  cookiesListEl.querySelectorAll('.cookie-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isPaid) {
        shakeBanner();
        trackPaywallHit();
        return;
      }
      const index = parseInt(btn.dataset.index);
      editingCookie = cookies[index];
      editCookieName.textContent = editingCookie.name;
      editCookieValue.value = editingCookie.value;
      editCookieModal.classList.remove('hidden');
      editCookieValue.focus();
    });
  });

  // Copy
  cookiesListEl.querySelectorAll('.cookie-copy-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const index = parseInt(btn.dataset.index);
      const cookie = cookies[index];
      const text = `${cookie.name}=${cookie.value}`;
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1000);
    });
  });

  // Delete
  cookiesListEl.querySelectorAll('.cookie-delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const index = parseInt(btn.dataset.index);
      const cookie = cookies[index];
      const cookieUrl = `http${cookie.secure ? 's' : ''}://${cookie.domain.replace(/^\./, '')}${cookie.path}`;
      await chrome.runtime.sendMessage({ type: 'delete-cookie', url: cookieUrl, name: cookie.name });
      await loadCookies();
      trackCoreFeatureUse();
    });
  });
}

// --- Load Storage ---

async function loadStorage() {
  if (!currentTab || !currentTab.id || currentUrl.startsWith('chrome://') || currentUrl.startsWith('chrome-extension://')) {
    localStorageListEl.innerHTML = '<div class="items-empty">Cannot access storage for this page.</div>';
    sessionStorageListEl.innerHTML = '<div class="items-empty">Cannot access storage for this page.</div>';
    localCountEl.textContent = '0';
    sessionCountEl.textContent = '0';
    return;
  }

  const response = await chrome.runtime.sendMessage({ type: 'get-storage', tabId: currentTab.id });
  localStorageData = response?.local || {};
  sessionStorageData = response?.session || {};
  localCountEl.textContent = Object.keys(localStorageData).length;
  sessionCountEl.textContent = Object.keys(sessionStorageData).length;
  renderLocalStorage();
  renderSessionStorage();
}

// --- Render localStorage ---

function renderLocalStorage() {
  renderStorageList(localStorageData, localStorageListEl, 'local');
}

// --- Render sessionStorage ---

function renderSessionStorage() {
  renderStorageList(sessionStorageData, sessionStorageListEl, 'session');
}

function renderStorageList(data, container, type) {
  const search = storageSearchEl.value.toLowerCase();
  let entries = Object.entries(data);

  if (search && isPaid) {
    entries = entries.filter(([key, value]) =>
      key.toLowerCase().includes(search) ||
      value.toLowerCase().includes(search)
    );
  }

  if (entries.length === 0) {
    container.innerHTML = `<div class="items-empty">No ${type}Storage items${search ? ' matching search' : ''}</div>`;
    return;
  }

  container.innerHTML = entries.map(([key, value]) => {
    const truncValue = value.length > 50 ? value.substring(0, 50) + '...' : value;
    const sizeBytes = new Blob([value]).size;
    const sizeStr = sizeBytes > 1024 ? `${(sizeBytes / 1024).toFixed(1)} KB` : `${sizeBytes} B`;

    return `<div class="item-card storage-card" data-key="${escapeHtml(key)}" data-type="${type}">
      <div class="item-header">
        <span class="item-name">${escapeHtml(key)}</span>
        <span class="size-badge">${sizeStr}</span>
      </div>
      <div class="item-value">${escapeHtml(truncValue)}</div>
      <div class="item-details hidden">
        <div class="detail-full-value">${escapeHtml(value)}</div>
      </div>
      <div class="item-actions">
        <button class="storage-copy-btn">Copy</button>
        <button class="storage-delete-btn">Delete</button>
      </div>
    </div>`;
  }).join('');

  attachStorageListeners(container, type);
}

function attachStorageListeners(container, type) {
  // Expand/collapse
  container.querySelectorAll('.storage-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.item-actions')) return;
      card.querySelector('.item-details').classList.toggle('hidden');
    });
  });

  // Copy
  container.querySelectorAll('.storage-copy-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const card = e.target.closest('.storage-card');
      const key = card.dataset.key;
      const data = type === 'local' ? localStorageData : sessionStorageData;
      await navigator.clipboard.writeText(data[key] || '');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1000);
    });
  });

  // Delete
  container.querySelectorAll('.storage-delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const card = e.target.closest('.storage-card');
      const key = card.dataset.key;
      await chrome.runtime.sendMessage({
        type: 'delete-storage-key',
        tabId: currentTab.id,
        storageType: type,
        key
      });
      await loadStorage();
      trackCoreFeatureUse();
    });
  });
}

// --- Export Cookies ---

function exportCookies() {
  const data = JSON.stringify(cookies, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cookies-${currentDomain}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// --- Settings ---

async function saveSettings() {
  await chrome.runtime.sendMessage({ type: 'save-cm-settings', settings });
}

// --- Helpers ---

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function shakeBanner() {
  upgradeBanner.classList.remove('hidden');
  upgradeBanner.classList.add('shake');
  setTimeout(() => upgradeBanner.classList.remove('shake'), 500);
}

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
