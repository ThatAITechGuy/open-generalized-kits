// Smart Bookmark Manager — Service Worker
// Bookmark scanning, dedup, dead link checking, search.

importScripts('../ExtPay.js');
const extpay = ExtPay('smart-bookmark-mgr');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

let deadLinkScanProgress = { running: false, progress: 0, results: [], total: 0, checked: 0 };

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "search-bookmarks":
      searchBookmarks(message.query).then(sendResponse);
      return true;
    case "find-duplicates":
      findDuplicates().then(sendResponse);
      return true;
    case "check-dead-links":
      if (message.bookmarks) {
        checkBookmarkBatch(message.bookmarks).then(sendResponse);
      } else {
        startDeadLinkScan().then(sendResponse);
      }
      return true;
    case "get-dead-link-progress":
      sendResponse(deadLinkScanProgress);
      return false;
    case "remove-bookmark":
      chrome.bookmarks.remove(message.id).then(() => sendResponse({ success: true })).catch(() => sendResponse({ success: false }));
      return true;
    case "remove-duplicates":
    case "delete-bookmarks":
      deleteBookmarks(message.ids).then(sendResponse);
      return true;
    case "get-stats":
      getBookmarkStats().then(sendResponse);
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

// --- Search ---

async function searchBookmarks(query) {
  if (!query || query.length < 2) return { results: [] };

  const tree = await chrome.bookmarks.getTree();
  const all = flattenTree(tree);
  const q = query.toLowerCase();

  const results = all
    .filter(b => b.url && (
      (b.title || "").toLowerCase().includes(q) ||
      (b.url || "").toLowerCase().includes(q)
    ))
    .slice(0, 50)
    .map(b => ({
      id: b.id,
      title: b.title,
      url: b.url,
      folder: getParentPath(b, all)
    }));

  return { results };
}

function getParentPath(bookmark, allNodes) {
  const parent = allNodes.find(n => n.children && n.children.some(c => c.id === bookmark.id));
  return parent?.title || "Root";
}

// --- Duplicates ---

async function findDuplicates() {
  const tree = await chrome.bookmarks.getTree();
  const all = flattenTree(tree);
  const urlMap = new Map();

  for (const bm of all) {
    if (!bm.url) continue;
    const normalized = normalizeUrl(bm.url);
    if (!urlMap.has(normalized)) urlMap.set(normalized, []);
    urlMap.get(normalized).push({
      id: bm.id,
      title: bm.title,
      url: bm.url,
      folder: getParentPath(bm, all)
    });
  }

  const duplicates = [...urlMap.entries()]
    .filter(([_, group]) => group.length > 1)
    .map(([url, bookmarks]) => ({ url, count: bookmarks.length, bookmarks }));

  return { duplicates, totalDuplicates: duplicates.reduce((sum, d) => sum + d.count - 1, 0) };
}

// --- Dead Link Check (batch from popup) ---

async function checkBookmarkBatch(bookmarks) {
  const deadLinks = [];
  await Promise.allSettled(
    bookmarks.map(async (bm) => {
      try {
        const resp = await fetch(bm.url, {
          method: "HEAD",
          signal: AbortSignal.timeout(8000)
        });
        if (resp.status >= 400) {
          deadLinks.push({ id: bm.id, title: bm.title, url: bm.url, status: resp.status });
        }
      } catch {
        deadLinks.push({ id: bm.id, title: bm.title, url: bm.url, status: "error" });
      }
    })
  );
  return { deadLinks };
}

// --- Dead Link Check (full scan) ---

async function startDeadLinkScan() {
  if (deadLinkScanProgress.running) return { success: false, error: "Scan already running" };

  const tree = await chrome.bookmarks.getTree();
  const all = flattenTree(tree).filter(b => b.url && b.url.startsWith("http"));

  deadLinkScanProgress = { running: true, progress: 0, results: [], total: all.length, checked: 0 };

  // Run scan in background
  scanDeadLinks(all);
  return { success: true, total: all.length };
}

async function scanDeadLinks(bookmarks) {
  const batchSize = 5;

  for (let i = 0; i < bookmarks.length; i += batchSize) {
    const batch = bookmarks.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(async (bm) => {
        try {
          const resp = await fetch(bm.url, {
            method: "HEAD",
            signal: AbortSignal.timeout(8000)
          });
          if (resp.status >= 400) {
            deadLinkScanProgress.results.push({
              id: bm.id,
              title: bm.title,
              url: bm.url,
              status: resp.status
            });
          }
        } catch {
          deadLinkScanProgress.results.push({
            id: bm.id,
            title: bm.title,
            url: bm.url,
            status: "error"
          });
        }
      })
    );

    deadLinkScanProgress.checked = Math.min(i + batchSize, bookmarks.length);
    deadLinkScanProgress.progress = Math.round((deadLinkScanProgress.checked / bookmarks.length) * 100);

    if (i + batchSize < bookmarks.length) {
      await new Promise(r => setTimeout(r, 300));
    }
  }

  deadLinkScanProgress.running = false;
  deadLinkScanProgress.progress = 100;
}

// --- Delete ---

async function deleteBookmarks(ids) {
  let deleted = 0;
  for (const id of ids) {
    try {
      await chrome.bookmarks.remove(id);
      deleted++;
    } catch { /* already deleted */ }
  }
  return { deleted };
}

// --- Stats ---

async function getBookmarkStats() {
  const tree = await chrome.bookmarks.getTree();
  const all = flattenTree(tree);
  const bookmarks = all.filter(b => b.url);
  const folders = all.filter(b => !b.url && b.title);

  // Find oldest bookmark
  let oldest = null;
  for (const b of bookmarks) {
    if (b.dateAdded && (!oldest || b.dateAdded < oldest.dateAdded)) {
      oldest = b;
    }
  }

  return {
    totalBookmarks: bookmarks.length,
    totalFolders: folders.length,
    oldest: oldest ? { title: oldest.title, date: oldest.dateAdded } : null
  };
}

// --- Helpers ---

function flattenTree(nodes, result = []) {
  for (const node of nodes) {
    result.push(node);
    if (node.children) flattenTree(node.children, result);
  }
  return result;
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
     "ref", "fbclid", "gclid", "mc_cid", "mc_eid"].forEach(p => u.searchParams.delete(p));
    const path = u.pathname.replace(/\/$/, "") || "/";
    return `${u.hostname}${path}${u.search}`.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}
