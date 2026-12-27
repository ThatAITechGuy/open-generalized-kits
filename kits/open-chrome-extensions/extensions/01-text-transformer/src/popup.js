// Text Transformer — Popup Logic
// Tabs, live preview, chaining, history.

const extpay = ExtPay('text-transformer-pro');

// --- State ---
let isPaid = false;
let chainSteps = [];

// --- DOM Refs ---
const inputEl = document.getElementById("input");
const outputEl = document.getElementById("output");
const outputStats = document.getElementById("output-stats");
const copyBtn = document.getElementById("copy-btn");
const swapBtn = document.getElementById("swap-btn");
const clearBtn = document.getElementById("clear-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");
const livePreview = document.getElementById("live-preview");
const previewGrid = document.getElementById("preview-grid");

// Chain
const chainInput = document.getElementById("chain-input");
const chainOutput = document.getElementById("chain-output");
const chainStepsEl = document.getElementById("chain-steps");
const chainAddSelect = document.getElementById("chain-add-select");
const chainRunBtn = document.getElementById("chain-run-btn");
const chainCopyBtn = document.getElementById("chain-copy-btn");
const chainClearBtn = document.getElementById("chain-clear");

// History
const historyList = document.getElementById("history-list");
const historyClearBtn = document.getElementById("history-clear-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  buildTransformButtons();
  buildChainPicker();
  loadHistory();
  setupTabs();
  setupInputListeners();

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
    });
  });
}

// --- Build Transform Buttons ---

function buildTransformButtons() {
  const groups = {};
  for (const [id, t] of Object.entries(TRANSFORMS)) {
    if (!groups[t.group]) groups[t.group] = [];
    groups[t.group].push({ id, ...t });
  }

  for (const [group, transforms] of Object.entries(groups)) {
    const container = document.querySelector(`.btn-group[data-group="${group}"]`);
    if (!container) continue;

    for (const t of transforms) {
      const btn = document.createElement("button");
      btn.dataset.transform = t.id;
      btn.textContent = t.label;
      if (!t.free) {
        btn.classList.add("premium");
        if (!isPaid) btn.classList.add("locked");
      }
      btn.addEventListener("click", () => onTransformClick(t.id));
      container.appendChild(btn);
    }
  }
}

function onTransformClick(id) {
  if (!FREE_TRANSFORMS.has(id) && !isPaid) {
    upgradeBanner.classList.remove("hidden");
    upgradeBanner.classList.add("shake");
    setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
    trackPaywallHit();
    return;
  }

  const text = inputEl.value;
  if (!text) { inputEl.focus(); return; }

  const result = applyTransform(id, text);
  outputEl.value = result;
  updateOutputStats(result);
  trackCoreFeatureUse();

  // Save to history
  chrome.runtime.sendMessage({
    type: "save-history",
    transformId: id,
    input: text.substring(0, 500),
    output: result.substring(0, 500)
  });
}

// --- Live Preview ---

function setupInputListeners() {
  let debounceTimer;
  inputEl.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => updateLivePreview(), 150);
  });
}

function updateLivePreview() {
  const text = inputEl.value;

  if (!text || text.length === 0) {
    livePreview.classList.add("hidden");
    document.getElementById("transform-buttons").classList.remove("collapsed");
    return;
  }

  // Show preview, collapse buttons
  livePreview.classList.remove("hidden");
  document.getElementById("transform-buttons").classList.add("collapsed");

  // Show previews for common transforms
  const previewTransforms = [
    "uppercase", "lowercase", "titlecase", "sentencecase",
    "camelcase", "snakecase", "kebabcase", "constantcase",
    "trim", "removebreaks", "reverse"
  ];

  previewGrid.innerHTML = "";

  for (const id of previewTransforms) {
    const t = TRANSFORMS[id];
    if (!t) continue;

    const isFree = FREE_TRANSFORMS.has(id);
    const isLocked = !isFree && !isPaid;

    let result;
    try {
      result = applyTransform(id, text);
    } catch {
      result = "[Error]";
    }

    // Don't show if result is identical to input
    if (result === text) continue;

    const item = document.createElement("div");
    item.className = `preview-item${isLocked ? " locked" : ""}`;
    item.innerHTML = `
      <span class="preview-label">${t.label}${isLocked ? " ★" : ""}</span>
      <span class="preview-value">${escapeHtml(result.substring(0, 80))}${result.length > 80 ? "..." : ""}</span>
    `;

    item.addEventListener("click", () => {
      if (isLocked) {
        upgradeBanner.classList.remove("hidden");
        upgradeBanner.classList.add("shake");
        setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
        trackPaywallHit();
        return;
      }
      outputEl.value = result;
      updateOutputStats(result);
      trackCoreFeatureUse();

      chrome.runtime.sendMessage({
        type: "save-history",
        transformId: id,
        input: text.substring(0, 500),
        output: result.substring(0, 500)
      });
    });

    previewGrid.appendChild(item);
  }
}

// --- Output Stats ---

function updateOutputStats(text) {
  if (!text) { outputStats.textContent = ""; return; }
  const words = text.split(/\s+/).filter(w => w.length > 0).length;
  const chars = text.length;
  const readMins = Math.max(1, Math.ceil(words / 200));
  outputStats.textContent = `${words} words | ${chars} chars | ~${readMins} min read`;
}

// --- Chain Builder ---

function buildChainPicker() {
  for (const [id, t] of Object.entries(TRANSFORMS)) {
    if (id === "wordcount") continue; // Doesn't make sense in a chain
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = `${t.label}${t.free ? "" : " ★"}`;
    chainAddSelect.appendChild(opt);
  }

  chainAddSelect.addEventListener("change", () => {
    const id = chainAddSelect.value;
    if (!id) return;
    if (!FREE_TRANSFORMS.has(id) && !isPaid) {
      upgradeBanner.classList.remove("hidden");
      chainAddSelect.value = "";
      return;
    }
    chainSteps.push(id);
    renderChainSteps();
    runChain();
    chainAddSelect.value = "";
  });

  chainRunBtn.addEventListener("click", runChain);

  chainCopyBtn.addEventListener("click", async () => {
    const text = chainOutput.value;
    if (!text) return;
    await navigator.clipboard.writeText(text);
    chainCopyBtn.textContent = "Copied!";
    setTimeout(() => { chainCopyBtn.textContent = "Copy Result"; }, 1500);
  });

  chainClearBtn.addEventListener("click", () => {
    chainSteps = [];
    renderChainSteps();
    chainOutput.value = "";
  });

  chainInput.addEventListener("input", () => {
    if (chainSteps.length > 0) runChain();
  });
}

function renderChainSteps() {
  if (chainSteps.length === 0) {
    chainStepsEl.innerHTML = '<div class="chain-empty">Click transforms below to build a chain</div>';
    return;
  }

  chainStepsEl.innerHTML = chainSteps.map((id, i) => {
    const t = TRANSFORMS[id];
    return `<div class="chain-step">
      <span class="chain-step-num">${i + 1}</span>
      <span class="chain-step-label">${t?.label || id}</span>
      <button class="chain-step-remove" data-index="${i}">&times;</button>
    </div>`;
  }).join('<div class="chain-arrow">→</div>');

  // Remove step handlers
  chainStepsEl.querySelectorAll(".chain-step-remove").forEach(btn => {
    btn.addEventListener("click", () => {
      chainSteps.splice(parseInt(btn.dataset.index), 1);
      renderChainSteps();
      runChain();
    });
  });
}

function runChain() {
  const text = chainInput.value;
  if (!text || chainSteps.length === 0) {
    chainOutput.value = "";
    return;
  }
  const result = applyChain(chainSteps, text);
  chainOutput.value = result;
}

// --- History ---

async function loadHistory() {
  const response = await chrome.runtime.sendMessage({ type: "get-history" });
  renderHistory(response?.history || []);
}

function renderHistory(history) {
  if (!history || history.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No transforms yet</div>';
    return;
  }

  historyList.innerHTML = history.map((item, i) => {
    const timeAgo = getTimeAgo(item.timestamp);
    return `<div class="history-item" data-index="${i}">
      <div class="history-meta">
        <span class="history-label">${escapeHtml(item.label)}</span>
        <span class="history-time">${timeAgo}</span>
      </div>
      <div class="history-input" title="${escapeHtml(item.input)}">${escapeHtml(item.input.substring(0, 60))}</div>
      <div class="history-arrow">↓</div>
      <div class="history-output" title="${escapeHtml(item.output)}">${escapeHtml(item.output.substring(0, 60))}</div>
      <div class="history-actions">
        <button class="history-copy" data-output="${encodeURIComponent(item.output)}">Copy</button>
        <button class="history-reuse" data-input="${encodeURIComponent(item.input)}" data-transform="${item.id}">Reuse</button>
      </div>
    </div>`;
  }).join("");

  // Event delegation
  historyList.addEventListener("click", async (e) => {
    const copyBtn = e.target.closest(".history-copy");
    if (copyBtn) {
      const text = decodeURIComponent(copyBtn.dataset.output);
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = "Copied!";
      setTimeout(() => { copyBtn.textContent = "Copy"; }, 1000);
    }

    const reuseBtn = e.target.closest(".history-reuse");
    if (reuseBtn) {
      inputEl.value = decodeURIComponent(reuseBtn.dataset.input);
      // Switch to transform tab
      document.querySelector('.tab[data-tab="transform"]').click();
      updateLivePreview();
    }
  });
}

historyClearBtn.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "clear-history" });
  renderHistory([]);
});

// --- Action Buttons ---

copyBtn.addEventListener("click", async () => {
  const text = outputEl.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  copyBtn.textContent = "Copied!";
  setTimeout(() => { copyBtn.textContent = "Copy Result"; }, 1500);
});

swapBtn.addEventListener("click", () => {
  const temp = inputEl.value;
  inputEl.value = outputEl.value;
  outputEl.value = temp;
  updateLivePreview();
});

clearBtn.addEventListener("click", () => {
  inputEl.value = "";
  outputEl.value = "";
  outputStats.textContent = "";
  livePreview.classList.add("hidden");
  document.getElementById("transform-buttons").classList.remove("collapsed");
  inputEl.focus();
});

upgradeBtn?.addEventListener("click", () => {
  extpay.openPaymentPage();
});

// --- Helpers ---

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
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
