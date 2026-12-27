// Blog SEO Analyzer — Popup Logic
// Triggers analysis via content script, displays score + breakdown, manages history.

const extpay = ExtPay('blog-seo-analyzer');

// --- State ---
let isPaid = false;
const FREE_CHECKS = ["Title Tag", "Meta Description", "H1 Heading", "Heading Structure"];
const MAX_HISTORY = 20;

// --- DOM Refs ---
const analyzeBtn = document.getElementById("analyze-btn");
const loadingEl = document.getElementById("loading");
const emptyState = document.getElementById("empty-state");
const resultsEl = document.getElementById("results");
const scoreRing = document.getElementById("score-ring");
const scoreCircle = document.getElementById("score-circle");
const scoreValue = document.getElementById("score-value");
const scoreLabel = document.getElementById("score-label");
const pageInfo = document.getElementById("page-info");
const statWords = document.getElementById("stat-words");
const statReadTime = document.getElementById("stat-read-time");
const statChecks = document.getElementById("stat-checks");
const checksList = document.getElementById("checks-list");
const exportBtn = document.getElementById("export-btn");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  setupListeners();
  loadHistory();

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
    exportBtn.classList.add("locked");
  } else {
    upgradeBanner.classList.add("hidden");
    exportBtn.classList.remove("locked");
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

// --- Listeners ---

function setupListeners() {
  analyzeBtn.addEventListener("click", runAnalysis);
  exportBtn.addEventListener("click", exportReport);
  clearHistoryBtn.addEventListener("click", clearHistory);
  upgradeBtn.addEventListener("click", handleUpgrade);
}

// --- Analysis ---

let lastResults = null;

async function runAnalysis() {
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Analyzing...";
  emptyState.classList.add("hidden");
  resultsEl.classList.add("hidden");
  loadingEl.classList.remove("hidden");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab");

    // Send message to content script
    const results = await chrome.tabs.sendMessage(tab.id, { type: "analyze-page" });

    if (!results || typeof results.score !== "number") {
      throw new Error("Analysis failed — content script did not respond");
    }

    results.title = tab.title || results.url || "Untitled";
    lastResults = results;

    renderResults(results);
    await saveToHistory(results);
    trackCoreFeatureUse();
  } catch (err) {
    emptyState.textContent = `Error: ${err.message}. Make sure you're on a web page and try again.`;
    emptyState.classList.remove("hidden");
    loadingEl.classList.add("hidden");
  }

  analyzeBtn.disabled = false;
  analyzeBtn.textContent = "Analyze This Page";
}

// --- Render Results ---

function renderResults(results) {
  loadingEl.classList.add("hidden");
  resultsEl.classList.remove("hidden");

  // Score ring
  const score = results.score;
  const circumference = 2 * Math.PI * 52; // ~326.73
  const offset = circumference - (score / 100) * circumference;
  scoreCircle.style.strokeDashoffset = offset;

  // Score color
  scoreRing.classList.remove("score-green", "score-yellow", "score-red");
  if (score >= 80) scoreRing.classList.add("score-green");
  else if (score >= 50) scoreRing.classList.add("score-yellow");
  else scoreRing.classList.add("score-red");

  // Animate score number
  animateScore(score);

  // Score label
  scoreLabel.textContent = score >= 80 ? "Great SEO!" :
    score >= 50 ? "Needs Improvement" : "Poor SEO";
  pageInfo.textContent = results.url;

  // Quick stats
  statWords.textContent = `${results.wordCount || "--"} words`;
  statReadTime.textContent = results.readTime || "-- min";
  const passed = results.checks.filter(c => c.score === c.maxScore).length;
  statChecks.textContent = `${passed}/${results.checks.length} passed`;

  // Checks
  renderChecks(results.checks);
}

function animateScore(target) {
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 30));
  const interval = setInterval(() => {
    current = Math.min(current + step, target);
    scoreValue.textContent = current;
    if (current >= target) clearInterval(interval);
  }, 20);
}

function renderChecks(checks) {
  checksList.innerHTML = "";

  // Group checks by category
  const categories = {
    "Title & Meta": ["Title Tag", "Meta Description"],
    "Headings": ["H1 Heading", "Heading Structure"],
    "Content": ["Word Count", "Readability"],
    "Images": ["Image Alt Text"],
    "Links": ["Links"],
    "Open Graph": ["Open Graph Tags"]
  };

  for (const [category, names] of Object.entries(categories)) {
    const catChecks = checks.filter(c => names.includes(c.name));
    if (catChecks.length === 0) continue;

    // Category label
    const catLabel = document.createElement("div");
    catLabel.className = "checks-category";
    catLabel.textContent = category;
    catLabel.style.cssText = "font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#999;margin-top:8px;margin-bottom:2px;padding-left:2px;";
    checksList.appendChild(catLabel);

    for (const check of catChecks) {
      const isFreeCheck = FREE_CHECKS.includes(check.name);
      const isLocked = !isPaid && !isFreeCheck;

      const item = document.createElement("div");
      item.className = "check-item" + (isLocked ? " locked" : "");

      // Determine status
      const ratio = check.score / check.maxScore;
      let status, icon;
      if (ratio >= 1) { status = "pass"; icon = "&#10003;"; }
      else if (ratio >= 0.5) { status = "warn"; icon = "!"; }
      else { status = "fail"; icon = "&#10005;"; }

      item.innerHTML = `
        <div class="check-top">
          <div class="check-icon ${status}">${icon}</div>
          <div class="check-info">
            <div class="check-name">${esc(check.name)}</div>
            <div class="check-detail">${esc(check.detail)}</div>
          </div>
          <div class="check-score">${check.score}/${check.maxScore}</div>
          <div class="check-chevron">&#9654;</div>
        </div>
        ${check.value ? `<div class="check-value">${esc(check.value)}</div>` : ""}
        ${check.suggestion ? `<div class="check-suggestion">${esc(check.suggestion)}</div>` : ""}
      `;

      if (!isLocked) {
        item.querySelector(".check-top").addEventListener("click", () => {
          item.classList.toggle("expanded");
        });
      }

      checksList.appendChild(item);
    }
  }
}

// --- History ---

async function saveToHistory(results) {
  const entry = {
    url: results.url,
    title: results.title,
    score: results.score,
    wordCount: results.wordCount,
    readTime: results.readTime,
    checks: results.checks.map(c => ({
      name: c.name,
      score: c.score,
      maxScore: c.maxScore,
      detail: c.detail,
      suggestion: c.suggestion
    }))
  };

  // Save via background
  chrome.runtime.sendMessage({ type: "save-analysis", analysis: entry });

  // Reload history display
  setTimeout(() => loadHistory(), 200);
}

async function loadHistory() {
  try {
    const response = await chrome.runtime.sendMessage({ type: "get-history" });
    const history = response?.history || [];
    renderHistory(history);
  } catch {
    renderHistory([]);
  }
}

function renderHistory(history) {
  if (!isPaid) {
    // Free users see last 3 entries only
    const limited = history.slice(0, 3);
    historyList.innerHTML = "";

    if (limited.length === 0) {
      historyList.innerHTML = '<div class="empty-state">No analyses yet</div>';
      return;
    }

    limited.forEach(entry => historyList.appendChild(createHistoryItem(entry)));

    if (history.length > 3) {
      const msg = document.createElement("div");
      msg.className = "history-locked-msg";
      msg.textContent = `${history.length - 3} more analyses available with PRO`;
      historyList.appendChild(msg);
    }
    return;
  }

  // Paid: show up to MAX_HISTORY
  const entries = history.slice(0, MAX_HISTORY);
  historyList.innerHTML = "";

  if (entries.length === 0) {
    historyList.innerHTML = '<div class="empty-state">No analyses yet</div>';
    return;
  }

  entries.forEach(entry => historyList.appendChild(createHistoryItem(entry)));
}

function createHistoryItem(entry) {
  const item = document.createElement("div");
  item.className = "history-item";

  const colorClass = entry.score >= 80 ? "green" : entry.score >= 50 ? "yellow" : "red";
  const timeStr = entry.timestamp ? formatTime(entry.timestamp) : "";

  item.innerHTML = `
    <div class="history-top">
      <div class="history-title">${esc(entry.title || "Untitled")}</div>
      <div class="history-score ${colorClass}">${entry.score}</div>
    </div>
    <div class="history-url">${esc(entry.url || "")}</div>
    ${timeStr ? `<div class="history-time">${timeStr}</div>` : ""}
  `;

  return item;
}

async function clearHistory() {
  if (!confirm("Clear all analysis history?")) return;
  await chrome.storage.local.set({ analysisHistory: [] });
  renderHistory([]);
}

// --- Export ---

function exportReport() {
  if (!isPaid) {
    shakeBanner();
    trackPaywallHit();
    return;
  }

  if (!lastResults) {
    shakeBanner();
    return;
  }

  const lines = [];
  lines.push("=== Blog SEO Analysis Report ===");
  lines.push(`URL: ${lastResults.url}`);
  lines.push(`Score: ${lastResults.score}/100`);
  lines.push(`Words: ${lastResults.wordCount} | Read time: ${lastResults.readTime}`);
  lines.push("");
  lines.push("--- Checks ---");

  for (const check of lastResults.checks) {
    const status = check.score === check.maxScore ? "PASS" :
      check.score >= check.maxScore * 0.5 ? "WARN" : "FAIL";
    lines.push(`[${status}] ${check.name}: ${check.detail} (${check.score}/${check.maxScore})`);
    if (check.suggestion) lines.push(`       Suggestion: ${check.suggestion}`);
  }

  lines.push("");
  lines.push(`Generated: ${new Date().toLocaleString()}`);

  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `seo-report-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// --- Upgrade ---

function handleUpgrade() {
  extpay.openPaymentPage();
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

// --- Utilities ---

function esc(str) {
  const el = document.createElement("span");
  el.textContent = str || "";
  return el.innerHTML;
}

function formatTime(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

// --- Start ---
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
