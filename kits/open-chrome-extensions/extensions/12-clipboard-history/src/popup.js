// Clipboard History Manager — Popup Logic
// Tabs, clip list, search, pin, delete, settings.

const extpay = ExtPay('clipboard-history-pro');

// --- State ---
let isPaid = false;
let allClips = [];
let expandedClipId = null;

// --- DOM Refs ---
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const clipList = document.getElementById('clip-list');
const pinnedList = document.getElementById('pinned-list');
const clipCount = document.getElementById('clip-count');
const captureBtn = document.getElementById('capture-btn');
const maxEntriesSlider = document.getElementById('max-entries-slider');
const maxEntriesValue = document.getElementById('max-entries-value');
const autoClearSlider = document.getElementById('auto-clear-slider');
const autoClearValue = document.getElementById('auto-clear-value');
const clearUnpinnedBtn = document.getElementById('clear-unpinned-btn');
const clearAllBtn = document.getElementById('clear-all-btn');
const upgradeBanner = document.getElementById('upgrade-banner');
const upgradeBtn = document.getElementById('upgrade-btn');

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  setupSearch();
  setupSettings();
  setupActions();
  await loadClips();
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

      // Refresh views on tab switch
      if (tab.dataset.tab === 'history') {
        renderClipList(allClips, clipList, false);
      } else if (tab.dataset.tab === 'pinned') {
        renderClipList(allClips.filter(c => c.pinned), pinnedList, true);
      }
    });
  });
}

// --- Search ---

function setupSearch() {
  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const query = searchInput.value.trim();
    searchClear.classList.toggle('hidden', !query);

    if (!isPaid && query) {
      shakeBanner();
      trackPaywallHit();
      searchInput.value = '';
      searchClear.classList.add('hidden');
      return;
    }

    debounceTimer = setTimeout(() => {
      filterClips(query);
    }, 150);
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.classList.add('hidden');
    renderClipList(allClips, clipList, false);
  });
}

function filterClips(query) {
  if (!query) {
    renderClipList(allClips, clipList, false);
    return;
  }
  const q = query.toLowerCase();
  const filtered = allClips.filter(c =>
    c.text.toLowerCase().includes(q) ||
    (c.source && c.source.toLowerCase().includes(q))
  );
  renderClipList(filtered, clipList, false);
}

// --- Load Clips ---

async function loadClips() {
  const response = await chrome.runtime.sendMessage({ type: 'get-history' });
  allClips = response?.clips || [];
  renderClipList(allClips, clipList, false);
  updateClipCount();
}

function updateClipCount() {
  const count = allClips.length;
  clipCount.textContent = `${count} clip${count !== 1 ? 's' : ''}`;
}

// --- Render Clip List ---

function renderClipList(clips, container, isPinnedView) {
  if (!clips || clips.length === 0) {
    const emptyMsg = isPinnedView
      ? 'No pinned clips yet. Pin important clips to keep them here.'
      : 'No clipboard history yet. Copy some text to get started.';
    container.innerHTML = `<div class="clip-empty">${emptyMsg}</div>`;
    return;
  }

  container.innerHTML = clips.map(clip => {
    const isExpanded = expandedClipId === clip.id;
    const preview = truncateText(clip.text, 100);
    const timeAgo = getTimeAgo(clip.timestamp);
    const sourceText = clip.source ? escapeHtml(clip.source) : '';
    const fullText = escapeHtml(clip.text);

    return `<div class="clip-item${clip.pinned ? ' pinned' : ''}${isExpanded ? ' expanded' : ''}" data-id="${clip.id}">
      <div class="clip-header">
        <span class="clip-source" title="${sourceText}">${sourceText}</span>
        <span class="clip-time">${timeAgo}</span>
      </div>
      <div class="clip-text" data-action="toggle" title="Click to expand">
        ${isExpanded ? `<pre class="clip-full">${fullText}</pre>` : `<span class="clip-preview">${escapeHtml(preview)}</span>`}
      </div>
      <div class="clip-actions">
        <button class="clip-btn clip-copy" data-action="copy" title="Copy to clipboard">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
          </svg>
          <span>Copy</span>
        </button>
        <button class="clip-btn clip-paste" data-action="paste" title="Paste to active field">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/>
            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
          </svg>
          <span>Paste</span>
        </button>
        <button class="clip-btn clip-pin${clip.pinned ? ' active' : ''}" data-action="pin" title="${clip.pinned ? 'Unpin' : 'Pin'}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="${clip.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
          <span>${clip.pinned ? 'Unpin' : 'Pin'}</span>
        </button>
        <button class="clip-btn clip-delete" data-action="delete" title="Delete">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
          </svg>
        </button>
      </div>
    </div>`;
  }).join('');

  // Event delegation
  container.addEventListener('click', handleClipAction);
}

// --- Clip Actions (event delegation) ---

async function handleClipAction(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const clipItem = btn.closest('.clip-item');
  if (!clipItem) return;

  const clipId = clipItem.dataset.id;
  const action = btn.dataset.action;

  if (action === 'toggle') {
    expandedClipId = expandedClipId === clipId ? null : clipId;
    renderClipList(allClips, clipList, false);
    return;
  }

  if (action === 'copy') {
    const clip = allClips.find(c => c.id === clipId);
    if (!clip) return;

    try {
      await navigator.clipboard.writeText(clip.text);
      const span = btn.querySelector('span');
      span.textContent = 'Copied!';
      setTimeout(() => { span.textContent = 'Copy'; }, 1500);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = clip.text;
      ta.style.cssText = 'position:fixed;opacity:0;top:-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      const span = btn.querySelector('span');
      span.textContent = 'Copied!';
      setTimeout(() => { span.textContent = 'Copy'; }, 1500);
    }
    trackCoreFeatureUse();
    return;
  }

  if (action === 'paste') {
    const clip = allClips.find(c => c.id === clipId);
    if (!clip) return;

    // Copy to clipboard, then close popup so user can paste
    try {
      await navigator.clipboard.writeText(clip.text);
    } catch {
      // Ignore
    }

    // Also try to paste directly via background -> content script
    chrome.runtime.sendMessage({
      type: 'paste-to-active',
      text: clip.text
    });

    const span = btn.querySelector('span');
    span.textContent = 'Sent!';
    setTimeout(() => { span.textContent = 'Paste'; }, 1000);
    trackCoreFeatureUse();
    return;
  }

  if (action === 'pin') {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: 'toggle-pin',
      id: clipId
    });

    if (response?.success) {
      const clip = allClips.find(c => c.id === clipId);
      if (clip) clip.pinned = response.pinned;

      // Re-render current view
      const activeTab = document.querySelector('.tab.active');
      if (activeTab?.dataset.tab === 'pinned') {
        renderClipList(allClips.filter(c => c.pinned), pinnedList, true);
      } else {
        renderClipList(allClips, clipList, false);
      }
    }
    return;
  }

  if (action === 'delete') {
    const response = await chrome.runtime.sendMessage({
      type: 'delete-entry',
      id: clipId
    });

    if (response?.success) {
      allClips = allClips.filter(c => c.id !== clipId);
      updateClipCount();

      // Re-render current view
      const activeTab = document.querySelector('.tab.active');
      if (activeTab?.dataset.tab === 'pinned') {
        renderClipList(allClips.filter(c => c.pinned), pinnedList, true);
      } else {
        const query = searchInput.value.trim();
        if (query) {
          filterClips(query);
        } else {
          renderClipList(allClips, clipList, false);
        }
      }
    }
    return;
  }
}

// --- Settings ---

function setupSettings() {
  // Load settings
  chrome.runtime.sendMessage({ type: 'get-settings' }, (response) => {
    const settings = response?.settings || {};
    const maxEntries = settings.maxEntries || 20;
    const autoClearDays = settings.autoClearDays || 0;

    maxEntriesSlider.value = maxEntries;
    maxEntriesValue.textContent = maxEntries;

    autoClearSlider.value = autoClearDays;
    autoClearValue.textContent = autoClearDays === 0 ? 'Never' : `${autoClearDays} days`;

    // Restrict slider if not paid
    if (!isPaid) {
      maxEntriesSlider.max = 20;
      autoClearSlider.disabled = true;
    }
  });

  maxEntriesSlider.addEventListener('input', () => {
    let val = parseInt(maxEntriesSlider.value);
    if (!isPaid && val > 20) {
      maxEntriesSlider.value = 20;
      val = 20;
      shakeBanner();
      trackPaywallHit();
    }
    maxEntriesValue.textContent = val;
  });

  maxEntriesSlider.addEventListener('change', () => {
    saveSettings();
  });

  autoClearSlider.addEventListener('input', () => {
    if (!isPaid) {
      autoClearSlider.value = 0;
      shakeBanner();
      trackPaywallHit();
      return;
    }
    const val = parseInt(autoClearSlider.value);
    autoClearValue.textContent = val === 0 ? 'Never' : `${val} days`;
  });

  autoClearSlider.addEventListener('change', () => {
    if (isPaid) saveSettings();
  });
}

function saveSettings() {
  const settings = {
    maxEntries: parseInt(maxEntriesSlider.value),
    autoClearDays: parseInt(autoClearSlider.value)
  };
  chrome.runtime.sendMessage({ type: 'save-settings', settings });
}

// --- Actions ---

function setupActions() {
  // Capture clipboard
  captureBtn.addEventListener('click', async () => {
    captureBtn.textContent = 'Capturing...';
    captureBtn.disabled = true;

    const response = await chrome.runtime.sendMessage({ type: 'capture-clipboard' });

    if (response?.success) {
      captureBtn.textContent = 'Captured!';
      await loadClips();
    } else {
      captureBtn.textContent = 'Failed';
    }

    setTimeout(() => {
      captureBtn.textContent = 'Capture';
      captureBtn.disabled = false;
    }, 1500);
  });

  // Clear unpinned
  clearUnpinnedBtn.addEventListener('click', async () => {
    if (!confirm('Clear all unpinned clips? Pinned clips will be kept.')) return;

    await chrome.runtime.sendMessage({ type: 'clear-history', force: false });
    await loadClips();
  });

  // Clear all
  clearAllBtn.addEventListener('click', async () => {
    if (!confirm('Delete ALL clips including pinned? This cannot be undone.')) return;

    await chrome.runtime.sendMessage({ type: 'clear-history', force: true });
    allClips = [];
    updateClipCount();
    renderClipList([], clipList, false);
    renderClipList([], pinnedList, true);
  });

  // Upgrade
  upgradeBtn?.addEventListener('click', () => {
    extpay.openPaymentPage();
  });
}

// --- Helpers ---

function shakeBanner() {
  upgradeBanner.classList.remove('hidden');
  upgradeBanner.classList.add('shake');
  setTimeout(() => upgradeBanner.classList.remove('shake'), 500);
}

function truncateText(text, maxLen) {
  if (!text) return '';
  // Replace newlines with spaces for preview
  const cleaned = text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.substring(0, maxLen) + '...';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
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
