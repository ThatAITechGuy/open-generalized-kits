// Tab Session Manager — Service Worker
// Session capture, restore, auto-save.

importScripts('../ExtPay.js');
const extpay = ExtPay('tab-session-manager');
extpay.startBackground();

const MAX_FREE_SESSIONS = 5;
const AUTOSAVE_INTERVAL = 5; // minutes

// --- Auto-save ---

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }

  chrome.alarms.create("auto-save", { periodInMinutes: AUTOSAVE_INTERVAL });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "auto-save") {
    try {
      const user = await extpay.getUser();
      if (!user.paid) return; // Auto-save is a PRO feature
    } catch {
      return;
    }
    await autoSaveSession();
  }
});

async function autoSaveSession() {
  const session = await captureCurrentSession("Auto-save");
  session.isAutoSave = true;

  const { autoSaves = [] } = await chrome.storage.local.get("autoSaves");
  autoSaves.unshift(session);
  if (autoSaves.length > 50) autoSaves.length = 50; // Keep last 50
  await chrome.storage.local.set({ autoSaves });
}

// --- Capture Session ---

async function captureCurrentSession(name) {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  let groups = [];

  try {
    groups = await chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT });
  } catch {
    // tabGroups not available (Firefox)
  }

  return {
    id: crypto.randomUUID(),
    name: name || `Session ${new Date().toLocaleString()}`,
    created: Date.now(),
    tabCount: tabs.length,
    tabs: tabs.map(t => ({
      url: t.url,
      title: t.title,
      favIconUrl: t.favIconUrl,
      pinned: t.pinned,
      groupId: t.groupId ?? -1
    })),
    groups: groups.map(g => ({
      id: g.id,
      title: g.title,
      color: g.color
    }))
  };
}

// --- Restore Session ---

async function restoreSession(sessionId, inNewWindow = false) {
  const { sessions = [] } = await chrome.storage.local.get("sessions");
  const session = sessions.find(s => s.id === sessionId);
  if (!session) return { success: false, error: "Session not found" };

  let windowId;
  if (inNewWindow) {
    const win = await chrome.windows.create({});
    windowId = win.id;
    // Close default new tab
    if (win.tabs?.[0]) {
      await chrome.tabs.remove(win.tabs[0].id);
    }
  } else {
    const win = await chrome.windows.getCurrent();
    windowId = win.id;
  }

  const groupMap = new Map();

  for (const tab of session.tabs) {
    const newTab = await chrome.tabs.create({
      url: tab.url,
      pinned: tab.pinned,
      windowId
    });

    // Recreate tab groups (Chrome only)
    if (tab.groupId && tab.groupId !== -1 && chrome.tabGroups) {
      const groupInfo = session.groups.find(g => g.id === tab.groupId);
      if (groupInfo) {
        try {
          if (!groupMap.has(tab.groupId)) {
            const newGroupId = await chrome.tabs.group({
              tabIds: [newTab.id],
              createProperties: { windowId }
            });
            await chrome.tabGroups.update(newGroupId, {
              title: groupInfo.title,
              color: groupInfo.color
            });
            groupMap.set(tab.groupId, newGroupId);
          } else {
            await chrome.tabs.group({
              tabIds: [newTab.id],
              groupId: groupMap.get(tab.groupId)
            });
          }
        } catch {
          // Tab groups API not available — skip
        }
      }
    }
  }

  return { success: true, tabsRestored: session.tabs.length };
}

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "save-session":
      (async () => {
        const session = await captureCurrentSession(message.name);
        const { sessions = [] } = await chrome.storage.local.get("sessions");
        sessions.unshift(session);
        await chrome.storage.local.set({ sessions });
        sendResponse({ success: true, session });
      })();
      return true;

    case "restore-session":
      restoreSession(message.sessionId, message.inNewWindow).then(sendResponse);
      return true;

    case "delete-session":
      (async () => {
        const { sessions = [] } = await chrome.storage.local.get("sessions");
        const filtered = sessions.filter(s => s.id !== message.sessionId);
        await chrome.storage.local.set({ sessions: filtered });
        sendResponse({ success: true });
      })();
      return true;

    case "get-sessions":
      chrome.storage.local.get(["sessions"]).then(({ sessions = [] }) => {
        sendResponse({ sessions });
      });
      return true;

    case "rename-session":
      (async () => {
        const { sessions = [] } = await chrome.storage.local.get("sessions");
        const session = sessions.find(s => s.id === message.sessionId);
        if (session) {
          session.name = message.name;
          await chrome.storage.local.set({ sessions });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: "Session not found" });
        }
      })();
      return true;

    case "get-current-tabs":
      (async () => {
        const allWindows = await chrome.windows.getAll({ populate: true });
        const windows = allWindows.map(win => ({
          id: win.id,
          tabs: (win.tabs || []).map(t => ({
            url: t.url,
            title: t.title,
            favIconUrl: t.favIconUrl,
            pinned: t.pinned,
            groupId: t.groupId ?? -1
          }))
        }));
        sendResponse({ windows });
      })();
      return true;

    case "update-settings":
      (async () => {
        const settings = message.settings || {};
        await chrome.storage.local.set({ settings });

        // Update auto-save alarm based on settings
        if (settings.autoSave) {
          chrome.alarms.create("auto-save", {
            periodInMinutes: settings.autoSaveInterval || AUTOSAVE_INTERVAL
          });
        } else {
          chrome.alarms.clear("auto-save");
        }

        sendResponse({ success: true });
      })();
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

// --- Keyboard Shortcut ---

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "save-session") {
    const session = await captureCurrentSession();
    const { sessions = [] } = await chrome.storage.local.get("sessions");
    sessions.unshift(session);
    await chrome.storage.local.set({ sessions });

    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Session Saved",
      message: `${session.tabCount} tabs saved as "${session.name}"`
    });
  }
});
