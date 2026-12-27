// Screenshot & Annotation — Popup Logic
// Capture visible area, manage recent screenshots, download/copy/edit.

const extpay = ExtPay('screenshot-annotate');

// --- Constants ---
const MAX_CAPTURES = 10;

// --- State ---
let isPaid = false;
let captures = [];

// --- DOM Refs ---
const captureVisibleBtn = document.getElementById("capture-visible-btn");
const captureFullBtn = document.getElementById("capture-full-btn");
const captureAreaBtn = document.getElementById("capture-area-btn");
const statusMsg = document.getElementById("status-msg");
const capturesGrid = document.getElementById("captures-grid");
const clearAllBtn = document.getElementById("clear-all-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadCaptures();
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
  // Always enable buttons so click handlers can show upgrade prompt
  captureFullBtn.disabled = false;
  captureAreaBtn.disabled = false;
}

// --- Capture ---

async function captureVisible() {
  captureVisibleBtn.classList.add("capturing");
  const svgEl = captureVisibleBtn.querySelector("svg");
  const origHTML = captureVisibleBtn.innerHTML;
  if (svgEl) svgEl.style.display = "none";
  captureVisibleBtn.lastChild.textContent = " Capturing...";

  try {
    // Delegate to background service worker for consistent storage
    const result = await chrome.runtime.sendMessage({ type: "capture-visible" });

    if (result?.success) {
      await loadCaptures();
      showStatus("Screenshot captured!", "success");
      trackCoreFeatureUse();
    } else {
      showStatus(result?.error || "Capture failed.", "error");
    }
  } catch (err) {
    console.error("Capture failed:", err);
    showStatus("Capture failed. Try refreshing the page.", "error");
  } finally {
    captureVisibleBtn.classList.remove("capturing");
    captureVisibleBtn.innerHTML = origHTML;
  }
}

function handlePremiumCapture(type) {
  if (!isPaid) {
    shakeBanner();
    trackPaywallHit();
    showStatus(`${type} requires PRO. Upgrade below!`, "error");
    return;
  }
  // Premium capture handled via background
  chrome.runtime.sendMessage({ type: `capture-${type}` });
}

// --- Storage ---

async function loadCaptures() {
  const result = await chrome.runtime.sendMessage({ type: "get-captures" });
  captures = (result?.captures || []).slice(0, MAX_CAPTURES);
  renderCaptures();
}

// --- Render ---

function renderCaptures() {
  if (captures.length === 0) {
    capturesGrid.innerHTML = '<div class="empty-state">No captures yet. Click the button above!</div>';
    clearAllBtn.classList.add("hidden");
    return;
  }

  clearAllBtn.classList.remove("hidden");

  capturesGrid.innerHTML = captures.map(cap => `
    <div class="capture-card" data-id="${cap.id}">
      <img class="capture-thumb" src="${cap.dataUrl}" alt="Screenshot" loading="lazy">
      <div class="card-overlay">
        <button class="edit-btn" title="Open in editor">
          <svg viewBox="0 0 16 16" fill="none">
            <path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="download-btn" title="Download PNG">
          <svg viewBox="0 0 16 16" fill="none">
            <path d="M8 2v8M8 10l-3-3M8 10l3-3M3 13h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="copy-btn" title="Copy to clipboard">
          <svg viewBox="0 0 16 16" fill="none">
            <rect x="5" y="5" width="8" height="8" rx="1" stroke="currentColor" stroke-width="1.3"/>
            <path d="M3 11V3a1 1 0 011-1h8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="delete-btn" title="Delete">
          <svg viewBox="0 0 16 16" fill="none">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <div class="card-time">${getTimeAgo(cap.timestamp)}</div>
    </div>
  `).join("");

  // Bind card actions
  capturesGrid.querySelectorAll(".capture-card").forEach(card => {
    const id = card.dataset.id;

    card.querySelector(".edit-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openInEditor(id);
    });

    card.querySelector(".download-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      downloadCapture(id);
    });

    card.querySelector(".copy-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      copyCapture(id);
    });

    card.querySelector(".delete-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      deleteCapture(id);
    });
  });
}

// --- Actions ---

function openInEditor(id) {
  const cap = captures.find(c => c.id === id);
  if (!cap) return;

  if (!isPaid) {
    shakeBanner();
    trackPaywallHit();
    showStatus("Annotation editor requires PRO.", "error");
    return;
  }

  // Store for editor to pick up, then open editor tab
  chrome.storage.session.set({ pendingScreenshot: cap.dataUrl });
  const editorUrl = chrome.runtime.getURL("src/editor.html");
  chrome.tabs.create({ url: editorUrl });
}

function downloadCapture(id) {
  const cap = captures.find(c => c.id === id);
  if (!cap) return;

  const timestamp = new Date(cap.timestamp);
  const dateStr = timestamp.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `screenshot-${dateStr}.png`;

  // Use chrome.downloads API
  chrome.downloads.download({
    url: cap.dataUrl,
    filename,
    saveAs: false
  }, (downloadId) => {
    if (chrome.runtime.lastError) {
      // Fallback: use anchor download
      fallbackDownload(cap.dataUrl, filename);
    } else {
      showStatus("Downloaded!", "success");
    }
  });
}

function fallbackDownload(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showStatus("Downloaded!", "success");
}

async function copyCapture(id) {
  const cap = captures.find(c => c.id === id);
  if (!cap) return;

  try {
    // Convert data URL to blob
    const response = await fetch(cap.dataUrl);
    const blob = await response.blob();

    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": blob })
    ]);
    showStatus("Copied to clipboard!", "success");
  } catch (err) {
    console.error("Copy failed:", err);
    showStatus("Copy failed. Try downloading instead.", "error");
  }
}

async function deleteCapture(id) {
  await chrome.runtime.sendMessage({ type: "delete-capture", id });
  captures = captures.filter(c => c.id !== id);
  renderCaptures();
}

async function clearAllCaptures() {
  await chrome.runtime.sendMessage({ type: "clear-captures" });
  captures = [];
  renderCaptures();
  showStatus("All captures cleared.", "success");
}

// --- Setup Listeners ---

function setupListeners() {
  captureVisibleBtn.addEventListener("click", captureVisible);

  captureFullBtn.addEventListener("click", () => {
    handlePremiumCapture("full-page");
  });

  captureAreaBtn.addEventListener("click", () => {
    handlePremiumCapture("selection");
  });

  clearAllBtn.addEventListener("click", clearAllCaptures);

  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// --- UI Helpers ---

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = `status-msg ${type}`;
  statusMsg.classList.remove("hidden");

  clearTimeout(showStatus._timer);
  showStatus._timer = setTimeout(() => {
    statusMsg.classList.add("hidden");
  }, 2500);
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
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
