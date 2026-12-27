// Email Template Manager — Popup Logic
// CRUD templates, variable substitution, search/filter, usage tracking.

const extpay = ExtPay('email-template-mgr');

// --- Constants ---
const FREE_TEMPLATE_LIMIT = 5;

// --- State ---
let isPaid = false;
let templates = [];
let variables = [];
let categories = [];

// --- DOM Refs ---
const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");
const templatesList = document.getElementById("templates-list");
const tplName = document.getElementById("tpl-name");
const tplCategory = document.getElementById("tpl-category");
const customCategory = document.getElementById("custom-category");
const tplBody = document.getElementById("tpl-body");
const tplEditId = document.getElementById("tpl-edit-id");
const varsDetected = document.getElementById("vars-detected");
const varsListPreview = document.getElementById("vars-list-preview");
const saveTplBtn = document.getElementById("save-tpl-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const varKeyInput = document.getElementById("var-key");
const varValueInput = document.getElementById("var-value");
const addVarBtn = document.getElementById("add-var-btn");
const variablesList = document.getElementById("variables-list");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// --- Init ---

async function init() {
  await checkPaymentStatus();
  setupTabs();
  await loadTemplates();
  await loadVariables();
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
    });
  });
}

// --- Load Templates ---

async function loadTemplates() {
  const response = await chrome.runtime.sendMessage({ type: "get-templates" });
  templates = response?.templates || [];
  buildCategoryList();
  renderTemplates(templates);
}

function buildCategoryList() {
  const cats = new Set();
  templates.forEach(t => { if (t.category) cats.add(t.category); });
  categories = [...cats].sort();

  // Update filter dropdown
  const current = categoryFilter.value;
  categoryFilter.innerHTML = '<option value="">All categories</option>';
  categories.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    categoryFilter.appendChild(opt);
  });
  categoryFilter.value = current;

  // Update create form dropdown (preserve built-in options, add custom)
  const builtIn = ["", "Sales", "Support", "Recruiting", "Follow-up", "Introduction"];
  const extra = categories.filter(c => !builtIn.includes(c));
  // Remove previously added custom options
  tplCategory.querySelectorAll(".custom-cat").forEach(el => el.remove());
  extra.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    opt.className = "custom-cat";
    tplCategory.appendChild(opt);
  });
}

function renderTemplates(list) {
  if (!list || list.length === 0) {
    templatesList.innerHTML = '<div class="empty-state">No templates found</div>';
    return;
  }

  // Sort: most recently updated first
  const sorted = [...list].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

  templatesList.innerHTML = sorted.map(t => {
    const preview = truncateText(t.body || "", 80);
    const catHtml = t.category
      ? `<span class="template-category">${escapeHtml(t.category)}</span>`
      : "";
    const usage = t.usageCount || 0;

    return `<div class="template-card" data-id="${escapeAttr(t.id)}">
      <div class="template-top">
        <span class="template-name" title="${escapeAttr(t.name)}">${escapeHtml(t.name)}</span>
        <div class="template-controls">
          <button class="insert-btn" data-id="${escapeAttr(t.id)}" title="Insert into email">Insert</button>
          <button class="copy-btn" data-id="${escapeAttr(t.id)}" title="Copy to clipboard">Copy</button>
          <button class="edit-btn" data-id="${escapeAttr(t.id)}" title="Edit template">Edit</button>
          <button class="delete" data-id="${escapeAttr(t.id)}" title="Delete template">Del</button>
        </div>
      </div>
      <div class="template-preview">${escapeHtml(preview)}</div>
      <div class="template-meta">
        ${catHtml}
        <span class="template-usage">Used ${usage} time${usage !== 1 ? "s" : ""}</span>
      </div>
    </div>`;
  }).join("");

  // Bind button events
  templatesList.querySelectorAll(".insert-btn").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); insertTemplate(btn.dataset.id); });
  });
  templatesList.querySelectorAll(".copy-btn").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); copyTemplate(btn.dataset.id); });
  });
  templatesList.querySelectorAll(".edit-btn").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); editTemplate(btn.dataset.id); });
  });
  templatesList.querySelectorAll(".delete").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); deleteTemplate(btn.dataset.id); });
  });
}

// --- Search & Filter ---

function filterTemplates() {
  const query = searchInput.value.trim().toLowerCase();
  const cat = categoryFilter.value;

  let filtered = templates;

  if (query) {
    filtered = filtered.filter(t =>
      (t.name || "").toLowerCase().includes(query) ||
      (t.body || "").toLowerCase().includes(query)
    );
  }

  if (cat) {
    filtered = filtered.filter(t => t.category === cat);
  }

  renderTemplates(filtered);
}

// --- Insert Template ---

async function insertTemplate(id) {
  const tpl = templates.find(t => t.id === id);
  if (!tpl) return;

  const processed = substituteVariables(tpl.body);

  // Send to content script via active tab
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      await chrome.tabs.sendMessage(tab.id, {
        type: "insert-template",
        body: processed
      });
    }
  } catch {
    // Content script not available — fall back to copy
    await copyToClipboard(processed);
    showToast("Copied to clipboard (no email compose detected)");
  }

  // Track usage
  await chrome.runtime.sendMessage({ type: "track-usage", id });
  await loadTemplates();
  showToast("Template inserted");
  trackCoreFeatureUse();
}

// --- Copy Template ---

async function copyTemplate(id) {
  const tpl = templates.find(t => t.id === id);
  if (!tpl) return;

  const processed = substituteVariables(tpl.body);
  await copyToClipboard(processed);

  // Track usage
  await chrome.runtime.sendMessage({ type: "track-usage", id });
  await loadTemplates();
  showToast("Copied to clipboard");
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

// --- Variable Substitution ---

function substituteVariables(body) {
  if (!isPaid && variables.length > 0) {
    // Free tier: no variable substitution
    return body;
  }

  let result = body;
  variables.forEach(v => {
    const pattern = new RegExp(`\\{\\{\\s*${escapeRegex(v.key)}\\s*\\}\\}`, "gi");
    result = result.replace(pattern, v.value);
  });
  return result;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractVariables(body) {
  const matches = body.match(/\{\{(\s*\w+\s*)\}\}/g) || [];
  return [...new Set(matches.map(m => m.replace(/\{\{\s*|\s*\}\}/g, "")))];
}

// --- Edit Template ---

function editTemplate(id) {
  const tpl = templates.find(t => t.id === id);
  if (!tpl) return;

  // Switch to Create tab
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
  document.querySelector('[data-tab="create"]').classList.add("active");
  document.getElementById("tab-create").classList.add("active");

  // Populate form
  tplEditId.value = tpl.id;
  tplName.value = tpl.name || "";
  tplBody.value = tpl.body || "";

  // Set category
  const builtIn = ["", "Sales", "Support", "Recruiting", "Follow-up", "Introduction"];
  if (tpl.category && builtIn.includes(tpl.category)) {
    tplCategory.value = tpl.category;
    customCategory.value = "";
  } else if (tpl.category) {
    tplCategory.value = tpl.category;
    customCategory.value = "";
  } else {
    tplCategory.value = "";
    customCategory.value = "";
  }

  saveTplBtn.textContent = "Update Template";
  cancelEditBtn.classList.remove("hidden");
  updateVarsPreview();
  tplName.focus();
}

function cancelEdit() {
  tplEditId.value = "";
  tplName.value = "";
  tplCategory.value = "";
  customCategory.value = "";
  tplBody.value = "";
  saveTplBtn.textContent = "Save Template";
  cancelEditBtn.classList.add("hidden");
  updateVarsPreview();
}

// --- Delete Template ---

async function deleteTemplate(id) {
  const tpl = templates.find(t => t.id === id);
  if (!tpl) return;

  if (!confirm(`Delete "${tpl.name}"?`)) return;

  await chrome.runtime.sendMessage({ type: "delete-template", id });
  await loadTemplates();
  showToast("Template deleted");
}

// --- Save Template ---

async function saveTemplate() {
  const name = tplName.value.trim();
  const body = tplBody.value.trim();
  const category = customCategory.value.trim() || tplCategory.value;
  const editId = tplEditId.value;

  if (!name) { tplName.focus(); tplName.style.borderColor = "#ef4444"; return; }
  if (!body) { tplBody.focus(); tplBody.style.borderColor = "#ef4444"; return; }

  // Freemium: check template limit
  if (!isPaid && !editId && templates.length >= FREE_TEMPLATE_LIMIT) {
    shakeBanner();
    trackPaywallHit();
    showToast("Free limit reached (5 templates)");
    return;
  }

  // Check category limit for free tier
  if (!isPaid && category) {
    const existingCats = new Set(templates.map(t => t.category).filter(Boolean));
    if (!existingCats.has(category) && existingCats.size >= 2) {
      shakeBanner();
      trackPaywallHit();
      showToast("Free tier: max 2 categories");
      return;
    }
  }

  const detectedVars = extractVariables(body);

  const template = {
    name,
    body,
    category: category || "",
    variables: detectedVars
  };

  if (editId) {
    template.id = editId;
    await chrome.runtime.sendMessage({ type: "update-template", template });
  } else {
    await chrome.runtime.sendMessage({ type: "save-template", template });
  }

  // Reset form
  cancelEdit();
  await loadTemplates();

  // Switch to templates tab
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
  document.querySelector('[data-tab="templates"]').classList.add("active");
  document.getElementById("tab-templates").classList.add("active");

  showToast(editId ? "Template updated" : "Template saved");
  trackCoreFeatureUse();
}

// --- Variables CRUD ---

async function loadVariables() {
  const { variables: vars = [] } = await chrome.storage.local.get("variables");
  variables = vars;
  renderVariables();
}

function renderVariables() {
  if (!variables || variables.length === 0) {
    variablesList.innerHTML = '<div class="empty-state">No variables defined yet</div>';
    return;
  }

  variablesList.innerHTML = variables.map((v, i) => {
    return `<div class="variable-item" data-index="${i}">
      <span class="variable-key">{{${escapeHtml(v.key)}}}</span>
      <span class="variable-equals">=</span>
      <span class="variable-value">${escapeHtml(v.value)}</span>
      <div class="variable-actions">
        <button class="var-edit-btn" data-index="${i}">Edit</button>
        <button class="delete var-del-btn" data-index="${i}">Del</button>
      </div>
    </div>`;
  }).join("");

  variablesList.querySelectorAll(".var-edit-btn").forEach(btn => {
    btn.addEventListener("click", () => startEditVariable(parseInt(btn.dataset.index)));
  });

  variablesList.querySelectorAll(".var-del-btn").forEach(btn => {
    btn.addEventListener("click", () => deleteVariable(parseInt(btn.dataset.index)));
  });
}

async function addVariable() {
  const key = varKeyInput.value.trim().replace(/^\{\{|\}\}$/g, "").trim();
  const value = varValueInput.value.trim();

  if (!key) { varKeyInput.focus(); return; }
  if (!value) { varValueInput.focus(); return; }

  // Freemium: limit variables
  if (!isPaid && variables.length >= 3) {
    shakeBanner();
    trackPaywallHit();
    showToast("Free tier: max 3 variables");
    return;
  }

  // Check if key already exists — update it
  const existing = variables.findIndex(v => v.key.toLowerCase() === key.toLowerCase());
  if (existing !== -1) {
    variables[existing].value = value;
  } else {
    variables.push({ key, value });
  }

  await chrome.storage.local.set({ variables });
  varKeyInput.value = "";
  varValueInput.value = "";
  renderVariables();
  showToast("Variable saved");
}

function startEditVariable(index) {
  const item = variablesList.querySelector(`[data-index="${index}"]`);
  const v = variables[index];
  if (!item || !v) return;

  const valueSpan = item.querySelector(".variable-value");
  const currentValue = v.value;

  // Replace value span with input
  const input = document.createElement("input");
  input.type = "text";
  input.className = "variable-value-input";
  input.value = currentValue;
  valueSpan.replaceWith(input);
  input.focus();
  input.select();

  // Update edit button to save
  const editBtn = item.querySelector(".var-edit-btn");
  editBtn.textContent = "Save";

  const saveEdit = async () => {
    const newValue = input.value.trim();
    if (newValue) {
      variables[index].value = newValue;
      await chrome.storage.local.set({ variables });
      showToast("Variable updated");
    }
    renderVariables();
  };

  editBtn.replaceWith(editBtn.cloneNode(true));
  const newEditBtn = item.querySelector(".var-edit-btn");
  newEditBtn.textContent = "Save";
  newEditBtn.addEventListener("click", saveEdit);

  input.addEventListener("keydown", e => {
    if (e.key === "Enter") saveEdit();
    if (e.key === "Escape") renderVariables();
  });
}

async function deleteVariable(index) {
  const v = variables[index];
  if (!v) return;

  variables.splice(index, 1);
  await chrome.storage.local.set({ variables });
  renderVariables();
  showToast("Variable deleted");
}

// --- Update Variables Preview (Create tab) ---

function updateVarsPreview() {
  const body = tplBody.value || "";
  const detected = extractVariables(body);

  if (detected.length > 0) {
    varsDetected.classList.add("has-vars");
    varsListPreview.innerHTML = detected.map(v =>
      `<span class="var-tag">{{${escapeHtml(v)}}}</span>`
    ).join("");
  } else {
    varsDetected.classList.remove("has-vars");
    varsListPreview.innerHTML = "";
  }
}

// --- Setup Listeners ---

function setupListeners() {
  // Search
  searchInput.addEventListener("input", filterTemplates);
  categoryFilter.addEventListener("change", filterTemplates);

  // Create form
  saveTplBtn.addEventListener("click", saveTemplate);
  cancelEditBtn.addEventListener("click", cancelEdit);

  // Variable detection in textarea
  tplBody.addEventListener("input", updateVarsPreview);

  // Reset border on focus
  tplName.addEventListener("focus", () => { tplName.style.borderColor = ""; });
  tplBody.addEventListener("focus", () => { tplBody.style.borderColor = ""; });

  // Variables tab
  addVarBtn.addEventListener("click", addVariable);
  varKeyInput.addEventListener("keydown", e => { if (e.key === "Enter") addVariable(); });
  varValueInput.addEventListener("keydown", e => { if (e.key === "Enter") addVariable(); });

  // Upgrade
  upgradeBtn?.addEventListener("click", () => {
    extpay.openPaymentPage();
  });
}

// --- Toast ---

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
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

function truncateText(text, maxLen) {
  if (text.length <= maxLen) return text;
  return text.substring(0, maxLen) + "...";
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
