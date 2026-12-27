// Smart Bookmark Manager — Popup Logic
// Search, dedup, dead link checking, stats dashboard.

const extpay = ExtPay('smart-bookmark-mgr');

// --- State ---
let isPaid = false;
let allBookmarks = [];
let allFolders = [];
let dupeScanCount = 0;
let deadScanRunning = false;
let deadPollTimer = null;

// --- DOM Refs ---
const searchInput = document.getElementById("search-input");
const folderFilter = document.getElementById("folder-filter");
const searchResults = document.getElementById("search-results");
const scanDupesBtn = document.getElementById("scan-dupes-btn");
const dupesCount = document.getElementById("dupes-count");
const dupesSummary = document.getElementById("dupes-summary");
const removeAllDupesBtn = document.getElementById("remove-all-dupes-btn");
const dupesList = document.getElementById("dupes-list");
const scanDeadBtn = document.getElementById("scan-dead-btn");
const deadProgress = document.getElementById("dead-progress");
const deadProgressFill = document.getElementById("dead-progress-fill");
const deadProgressText = document.getElementById("dead-progress-text");
const deadResults = document.getElementById("dead-results");
const statTotal = document.getElementById("stat-total");
const statFolders = document.getElementById("stat-folders");
const statDuplicates = document.getElementById("stat-duplicates");
const statDead = document.getElementById("stat-dead");
const statOldest = document.getElementById("stat-oldest");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  await loadAllBookmarks();
  populateFolderFilter();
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

      // Load data when switching to stats tab
      if (tab.dataset.tab === "stats") loadStats();
    });
  });
}

// --- Load All Bookmarks ---

async function loadAllBookmarks() {
  const tree = await chrome.bookmarks.getTree();
  allBookmarks = [];
  allFolders = [];
  flattenTree(tree, []);
}

function flattenTree(nodes, path) {
  for (const node of nodes) {
    if (node.url) {
      allBookmarks.push({
        id: node.id,
        title: node.title || "",
        url: node.url,
        folder: path.join(" / ") || "Root",
        dateAdded: node.dateAdded || 0
      });
    } else if (node.title) {
      allFolders.push({
        id: node.id,
        title: node.title,
        path: [...path, node.title].join(" / ")
      });
    }
    if (node.children) {
      flattenTree(node.children, node.title ? [...path, node.title] : path);
    }
  }
}

function populateFolderFilter() {
  folderFilter.innerHTML = '<option value="">All folders</option>';
  const uniqueFolders = [...new Set(allBookmarks.map(b => b.folder))].sort();
  for (const f of uniqueFolders) {
    const opt = document.createElement("option");
    opt.value = f;
    opt.textContent = f.length > 40 ? "..." + f.slice(-37) : f;
    folderFilter.appendChild(opt);
  }
}

// --- Setup Listeners ---

function setupListeners() {
  // Search
  let searchTimeout;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => performSearch(), 150);
  });

  folderFilter.addEventListener("change", () => performSearch());

  // Duplicates
  scanDupesBtn.addEventListener("click", scanDuplicates);
  removeAllDupesBtn.addEventListener("click", removeAllDuplicates);

  // Dead links
  scanDeadBtn.addEventListener("click", scanDeadLinks);

  // Upgrade
  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// --- Search ---

function performSearch() {
  const query = searchInput.value.trim().toLowerCase();
  const folder = folderFilter.value;

  if (!query) {
    searchResults.innerHTML = '<div class="empty-state">Type to search your bookmarks</div>';
    return;
  }

  const terms = query.split(/\s+/);
  let results = allBookmarks.filter(bm => {
    if (folder && bm.folder !== folder) return false;
    const text = `${bm.title} ${bm.url}`.toLowerCase();
    return terms.every(term => fuzzyMatch(text, term));
  });

  // Sort by relevance: title matches first, then URL matches
  results.sort((a, b) => {
    const aTitle = terms.every(t => a.title.toLowerCase().includes(t)) ? 0 : 1;
    const bTitle = terms.every(t => b.title.toLowerCase().includes(t)) ? 0 : 1;
    return aTitle - bTitle;
  });

  results = results.slice(0, 50);

  if (results.length === 0) {
    searchResults.innerHTML = '<div class="empty-state">No bookmarks found</div>';
    return;
  }

  searchResults.innerHTML = results.map(bm => `
    <div class="result-item" data-url="${escapeAttr(bm.url)}">
      <div class="result-title">${highlightMatch(escapeHtml(bm.title), terms)}</div>
      <div class="result-url">${escapeHtml(truncateUrl(bm.url))}</div>
      <span class="result-folder">${escapeHtml(bm.folder)}</span>
    </div>
  `).join("") + `<div class="result-count">${results.length} result${results.length !== 1 ? "s" : ""}</div>`;

  searchResults.querySelectorAll(".result-item").forEach(item => {
    item.addEventListener("click", () => {
      chrome.tabs.create({ url: item.dataset.url });
    });
  });

  trackCoreFeatureUse();
}

function fuzzyMatch(text, term) {
  if (text.includes(term)) return true;
  // Simple fuzzy: allow 1 character skip
  let ti = 0;
  for (let i = 0; i < term.length; i++) {
    const idx = text.indexOf(term[i], ti);
    if (idx === -1) return false;
    ti = idx + 1;
  }
  return true;
}

function highlightMatch(html, terms) {
  let result = html;
  for (const term of terms) {
    const regex = new RegExp(`(${escapeRegex(term)})`, "gi");
    result = result.replace(regex, "<mark>$1</mark>");
  }
  return result;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// --- Duplicates ---

async function scanDuplicates() {
  if (!isPaid && dupeScanCount >= 1) {
    shakeBanner();
    trackPaywallHit();
    return;
  }

  scanDupesBtn.textContent = "Scanning...";
  scanDupesBtn.disabled = true;

  const response = await chrome.runtime.sendMessage({ type: "find-duplicates" });
  const { duplicates, totalDuplicates } = response || { duplicates: [], totalDuplicates: 0 };

  dupeScanCount++;
  scanDupesBtn.textContent = "Scan for Duplicates";
  scanDupesBtn.disabled = false;

  // Update summary
  dupesSummary.classList.remove("hidden");
  if (duplicates.length === 0) {
    dupesCount.textContent = "No duplicates found!";
    dupesSummary.classList.add("clean");
    removeAllDupesBtn.classList.add("hidden");
    dupesList.innerHTML = '<div class="empty-state">Your bookmarks are clean!</div>';
    return;
  }

  dupesSummary.classList.remove("clean");
  dupesCount.textContent = `${duplicates.length} group${duplicates.length !== 1 ? "s" : ""} (${totalDuplicates} extra)`;

  if (isPaid) {
    removeAllDupesBtn.classList.remove("hidden");
  }

  renderDuplicates(duplicates);
  trackCoreFeatureUse();

  // Store for bulk removal
  dupesList.dataset.groups = JSON.stringify(duplicates);
}

function renderDuplicates(duplicates) {
  dupesList.innerHTML = duplicates.map((group, gi) => {
    const items = group.bookmarks.map((bm, bi) => {
      const isKeep = bi === 0;
      return `<div class="dupe-item">
        <div class="dupe-item-info">
          <div class="dupe-item-title">${escapeHtml(bm.title || "Untitled")}</div>
          <div class="dupe-item-folder">${escapeHtml(getFolderPath(bm))}</div>
        </div>
        ${isKeep ? '<span class="dupe-item-keep">Keep</span>' : `<button class="dupe-remove-btn" data-id="${escapeAttr(bm.id)}">Remove</button>`}
      </div>`;
    }).join("");

    return `<div class="dupe-group">
      <div class="dupe-group-header">
        <span class="dupe-group-url" title="${escapeAttr(group.url)}">${escapeHtml(truncateUrl(group.url))}</span>
        <span class="dupe-group-count">${group.count}x</span>
      </div>
      ${items}
    </div>`;
  }).join("");

  // Individual remove buttons
  dupesList.querySelectorAll(".dupe-remove-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      btn.textContent = "...";
      btn.disabled = true;
      await chrome.runtime.sendMessage({ type: "delete-bookmarks", ids: [id] });
      // Refresh bookmarks and re-scan
      await loadAllBookmarks();
      populateFolderFilter();
      await scanDuplicates();
    });
  });
}

async function removeAllDuplicates() {
  if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }

  const groupsJson = dupesList.dataset.groups;
  if (!groupsJson) return;

  const groups = JSON.parse(groupsJson);
  // Collect all duplicate IDs except the first in each group (the one we keep)
  const idsToRemove = [];
  for (const group of groups) {
    for (let i = 1; i < group.bookmarks.length; i++) {
      idsToRemove.push(group.bookmarks[i].id);
    }
  }

  if (idsToRemove.length === 0) return;

  removeAllDupesBtn.textContent = `Removing ${idsToRemove.length}...`;
  removeAllDupesBtn.disabled = true;

  await chrome.runtime.sendMessage({ type: "delete-bookmarks", ids: idsToRemove });

  // Refresh
  await loadAllBookmarks();
  populateFolderFilter();

  removeAllDupesBtn.textContent = "Remove All Duplicates";
  removeAllDupesBtn.disabled = false;

  // Re-scan to confirm clean
  dupeScanCount--; // Don't count the re-scan
  await scanDuplicates();
}

function getFolderPath(bm) {
  // Try to find the folder in our flattened list
  const match = allBookmarks.find(b => b.id === bm.id);
  return match ? match.folder : "Unknown";
}

// --- Dead Links ---

async function scanDeadLinks() {
  if (!isPaid) {
    shakeBanner();
    trackPaywallHit();
    return;
  }

  if (deadScanRunning) return;
  deadScanRunning = true;

  scanDeadBtn.textContent = "Scanning...";
  scanDeadBtn.disabled = true;
  deadProgress.classList.remove("hidden");
  deadProgressFill.style.width = "0%";
  deadProgressText.textContent = "Preparing scan...";
  deadResults.innerHTML = "";

  // Get all bookmarks with URLs (filter out chrome:// etc)
  const scannable = allBookmarks.filter(bm =>
    bm.url && (bm.url.startsWith("http://") || bm.url.startsWith("https://"))
  );

  const totalToScan = scannable.length;
  const batchSize = 5;
  const deadLinks = [];
  let scanned = 0;

  // Process in batches using the background service worker
  for (let i = 0; i < scannable.length; i += batchSize) {
    const batch = scannable.slice(i, i + batchSize);
    const response = await chrome.runtime.sendMessage({
      type: "check-dead-links",
      bookmarks: batch
    });

    if (response?.deadLinks) {
      deadLinks.push(...response.deadLinks);
    }

    scanned += batch.length;
    const progress = Math.round((scanned / totalToScan) * 100);
    deadProgressFill.style.width = `${progress}%`;
    deadProgressText.textContent = `Scanning... ${progress}% (${scanned}/${totalToScan})`;
  }

  // Done
  deadScanRunning = false;
  scanDeadBtn.textContent = "Scan for Dead Links";
  scanDeadBtn.disabled = false;
  deadProgressFill.style.width = "100%";
  deadProgressText.textContent = `Done! Checked ${totalToScan} bookmarks.`;

  // Store dead link count for stats
  await chrome.storage.local.set({ deadLinkCount: deadLinks.length });

  renderDeadLinks(deadLinks, totalToScan);
  trackCoreFeatureUse();
}

function renderDeadLinks(deadLinks, totalChecked) {
  if (deadLinks.length === 0) {
    deadResults.innerHTML = '<div class="empty-state">All bookmarks are alive!</div>';
    return;
  }

  deadResults.innerHTML = deadLinks.map(link => {
    const badgeClass = getBadgeClass(link.status);
    const statusText = link.status === "error" ? "ERR" : String(link.status);

    return `<div class="dead-item">
      <div class="dead-item-info">
        <div class="dead-item-title">${escapeHtml(link.title || "Untitled")}</div>
        <div class="dead-item-url">${escapeHtml(truncateUrl(link.url))}</div>
      </div>
      <span class="dead-status-badge ${badgeClass}">${statusText}</span>
      <button class="dead-remove-btn" data-id="${escapeAttr(link.id)}">Remove</button>
    </div>`;
  }).join("") + `<div class="dead-summary">${deadLinks.length} dead link${deadLinks.length !== 1 ? "s" : ""} of ${totalChecked} checked</div>`;

  deadResults.querySelectorAll(".dead-remove-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      btn.textContent = "...";
      btn.disabled = true;
      await chrome.runtime.sendMessage({ type: "delete-bookmarks", ids: [id] });
      btn.closest(".dead-item").remove();
      await loadAllBookmarks();
    });
  });
}

function getBadgeClass(status) {
  if (status === "error") return "badge-error";
  if (status === 404) return "badge-404";
  if (status >= 500) return "badge-5xx";
  return "badge-error";
}

// --- Stats ---

async function loadStats() {
  const response = await chrome.runtime.sendMessage({ type: "get-stats" });
  if (!response) return;

  statTotal.textContent = response.totalBookmarks ?? "--";
  statFolders.textContent = response.totalFolders ?? "--";

  // Duplicates count from last scan
  const dupResponse = await chrome.runtime.sendMessage({ type: "find-duplicates" });
  statDuplicates.textContent = dupResponse?.totalDuplicates ?? "--";

  // Dead link count from storage
  const { deadLinkCount } = await chrome.storage.local.get("deadLinkCount");
  statDead.textContent = deadLinkCount ?? "--";

  // Oldest bookmark
  if (allBookmarks.length > 0) {
    const oldest = allBookmarks
      .filter(b => b.dateAdded > 0)
      .sort((a, b) => a.dateAdded - b.dateAdded)[0];
    if (oldest) {
      const date = new Date(oldest.dateAdded);
      statOldest.textContent = date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
      });
      statOldest.title = oldest.title;
    }
  }

  // Gate stats behind freemium — free users see totals, paid see all
  if (!isPaid) {
    statDead.textContent = "--";
    statDead.title = "Upgrade to see dead link stats";
  }
}

// --- Helpers ---

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML;
}

function escapeAttr(str) {
  return (str || "").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function truncateUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 30 ? u.pathname.substring(0, 30) + "..." : u.pathname;
    return u.hostname + path;
  } catch {
    return url.substring(0, 50);
  }
}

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
