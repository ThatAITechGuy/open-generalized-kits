// Tab Session Manager — Side Panel Logic
// Simplified view: save, restore, delete sessions.

const extpay = ExtPay('tab-session-manager');

let isPaid = false;
const MAX_FREE_SESSIONS = 3;

const saveSessionBtn = document.getElementById("save-session-btn");
const saveNameRow = document.getElementById("save-name-row");
const saveNameInput = document.getElementById("save-name-input");
const saveNameConfirm = document.getElementById("save-name-confirm");
const saveNameCancel = document.getElementById("save-name-cancel");
const sessionsList = document.getElementById("sessions-list");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

async function init() {
  try {
    const user = await extpay.getUser();
    isPaid = user.paid;
  } catch { isPaid = false; }

  if (!isPaid) upgradeBanner.classList.remove("hidden");
  else upgradeBanner.classList.add("hidden");

  loadSessions();
  setupListeners();
}

async function loadSessions() {
  const response = await chrome.runtime.sendMessage({ type: "get-sessions" });
  renderSessions(response?.sessions || []);
}

function renderSessions(sessions) {
  if (!sessions || sessions.length === 0) {
    sessionsList.innerHTML = '<div class="empty-state">No saved sessions yet</div>';
    return;
  }

  sessionsList.innerHTML = sessions.map(session => {
    const date = getTimeAgo(session.created);
    return `<div class="session-card" data-id="${esc(session.id)}">
      <div class="session-top">
        <input class="session-name" value="${esc(session.name)}" data-id="${esc(session.id)}" maxlength="60">
        <div class="session-controls">
          <button class="restore-btn" data-id="${esc(session.id)}">Restore</button>
          <button class="delete-btn" data-id="${esc(session.id)}">Del</button>
        </div>
      </div>
      <div class="session-meta">
        <span class="tab-count-badge">${session.tabCount || (session.tabs || []).length} tabs</span>
        <span class="session-date">${date}</span>
      </div>
    </div>`;
  }).join("");

  sessionsList.querySelectorAll(".session-name").forEach(input => {
    input.addEventListener("change", async () => {
      const newName = input.value.trim();
      if (!newName) return;
      await chrome.runtime.sendMessage({ type: "rename-session", sessionId: input.dataset.id, name: newName });
    });
  });

  sessionsList.querySelectorAll(".restore-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      btn.textContent = "...";
      const result = await chrome.runtime.sendMessage({ type: "restore-session", sessionId: btn.dataset.id, inNewWindow: false });
      btn.textContent = result?.success ? "Done!" : "Error";
      setTimeout(() => { btn.textContent = "Restore"; }, 1000);
    });
  });

  sessionsList.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "delete-session", sessionId: btn.dataset.id });
      loadSessions();
    });
  });
}

function setupListeners() {
  saveSessionBtn.addEventListener("click", () => {
    checkSessionLimitThen(() => {
      saveNameRow.classList.remove("hidden");
      saveSessionBtn.classList.add("hidden");
      saveNameInput.focus();
    });
  });

  saveNameConfirm.addEventListener("click", async () => {
    const name = saveNameInput.value.trim() || undefined;
    saveNameConfirm.textContent = "Saving...";
    saveNameConfirm.disabled = true;
    const result = await chrome.runtime.sendMessage({ type: "save-session", name });
    if (result?.success) {
      saveNameInput.value = "";
      saveNameRow.classList.add("hidden");
      saveSessionBtn.classList.remove("hidden");
      loadSessions();
    }
    saveNameConfirm.textContent = "Save";
    saveNameConfirm.disabled = false;
  });

  saveNameCancel.addEventListener("click", () => {
    saveNameRow.classList.add("hidden");
    saveSessionBtn.classList.remove("hidden");
    saveNameInput.value = "";
  });

  saveNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveNameConfirm.click();
    if (e.key === "Escape") saveNameCancel.click();
  });

  upgradeBtn?.addEventListener("click", () => { extpay.openPaymentPage(); });
}

async function checkSessionLimitThen(callback) {
  if (isPaid) { callback(); return; }
  const response = await chrome.runtime.sendMessage({ type: "get-sessions" });
  if ((response?.sessions || []).length >= MAX_FREE_SESSIONS) {
    shakeBanner();
    return;
  }
  callback();
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

function esc(str) {
  return (str || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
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

init();
