// Focus Timer — Service Worker
// Timer state machine, URL blocking via declarativeNetRequest, stats tracking.

importScripts('../ExtPay.js');
const extpay = ExtPay('focus-timer-blocker');
extpay.startBackground();

// --- Welcome Page ---

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

// --- Timer States ---
const STATES = { IDLE: "IDLE", FOCUS: "FOCUS", BREAK: "BREAK" };

// --- Alarm Handlers ---

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "session-end") {
    await onSessionEnd();
  }
});

async function onSessionEnd() {
  const { timerState } = await chrome.storage.session.get("timerState");

  if (timerState === STATES.FOCUS) {
    // Focus session ended — start break
    await recordFocusTime();
    await disableBlocking();

    chrome.notifications.create("break-start", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Focus session complete!",
      message: "Time for a break. Great work!"
    });

    const { settings } = await chrome.storage.local.get("settings");
    const breakDuration = settings?.breakDuration || 5;
    await startBreak(breakDuration);

  } else if (timerState === STATES.BREAK) {
    // Break ended
    chrome.notifications.create("break-end", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Break is over",
      message: "Ready for another focus session?"
    });

    await chrome.storage.session.set({ timerState: STATES.IDLE, endTime: null });
    chrome.action.setBadgeText({ text: "" });
  }
}

// --- Focus Session ---

async function startFocus(durationMinutes) {
  const endTime = Date.now() + durationMinutes * 60 * 1000;

  await chrome.storage.session.set({
    timerState: STATES.FOCUS,
    endTime,
    startTime: Date.now(),
    duration: durationMinutes
  });

  chrome.alarms.create("session-end", { when: endTime });

  // Enable URL blocking
  const { blockedSites = [] } = await chrome.storage.local.get("blockedSites");
  await enableBlocking(blockedSites);

  // Update badge
  chrome.action.setBadgeText({ text: `${durationMinutes}m` });
  chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
}

async function startBreak(durationMinutes) {
  const endTime = Date.now() + durationMinutes * 60 * 1000;

  await chrome.storage.session.set({
    timerState: STATES.BREAK,
    endTime,
    startTime: Date.now(),
    duration: durationMinutes
  });

  chrome.alarms.create("session-end", { when: endTime });
  chrome.action.setBadgeText({ text: "BRK" });
  chrome.action.setBadgeBackgroundColor({ color: "#22C55E" });
}

async function stopTimer() {
  await chrome.alarms.clear("session-end");
  await disableBlocking();
  await chrome.storage.session.set({ timerState: STATES.IDLE, endTime: null });
  chrome.action.setBadgeText({ text: "" });
}

// --- URL Blocking ---

async function enableBlocking(domains) {
  const rules = domains.map((domain, index) => ({
    id: index + 1,
    priority: 1,
    action: {
      type: "redirect",
      redirect: { extensionPath: "/src/blocked.html" }
    },
    condition: {
      urlFilter: `||${domain}`,
      resourceTypes: ["main_frame"]
    }
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: rules.map(r => r.id),
    addRules: rules
  });
}

async function disableBlocking() {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  if (existingRules.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRules.map(r => r.id),
      addRules: []
    });
  }
}

// --- Stats ---

async function recordFocusTime() {
  const { startTime } = await chrome.storage.session.get("startTime");
  if (!startTime) return;

  const minutes = Math.round((Date.now() - startTime) / 60000);
  const today = new Date().toISOString().split("T")[0]; // "2026-03-05"

  const { focusHistory = {} } = await chrome.storage.local.get("focusHistory");
  focusHistory[today] = (focusHistory[today] || 0) + minutes;

  // Update streak
  const { streak = { current: 0, longest: 0, lastDate: '' } } = await chrome.storage.local.get("streak");
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  if (streak.lastDate !== today) {
    // First session of a new day
    if (focusHistory[yesterday] > 0) {
      streak.current += 1;
    } else {
      streak.current = 1;
    }
    streak.lastDate = today;
    streak.longest = Math.max(streak.longest, streak.current);
  }

  await chrome.storage.local.set({ focusHistory, streak });
}

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "start-focus":
      startFocus(message.duration || 25).then(() => sendResponse({ success: true }));
      return true;
    case "start-break":
      startBreak(message.duration || 5).then(() => sendResponse({ success: true }));
      return true;
    case "stop":
      stopTimer().then(() => sendResponse({ success: true }));
      return true;
    case "get-state":
      chrome.storage.session.get(["timerState", "endTime", "duration"]).then(sendResponse);
      return true;

    case "get-timer-state":
      handleGetTimerState().then(sendResponse);
      return true;
    case "start-timer":
      handleStartTimer().then(sendResponse);
      return true;
    case "pause-timer":
      handlePauseTimer().then(sendResponse);
      return true;
    case "reset-timer":
      stopTimer().then(() => sendResponse({ success: true }));
      return true;
    case "get-stats":
      handleGetStats().then(sendResponse);
      return true;
    case "get-settings":
      handleGetSettings().then(sendResponse);
      return true;
    case "update-settings":
      chrome.storage.local.set({ settings: message.settings }).then(() => sendResponse({ success: true }));
      return true;
    case "add-blocked-site":
      handleAddBlockedSite(message.url).then(sendResponse);
      return true;
    case "remove-blocked-site":
      handleRemoveBlockedSite(message.url).then(sendResponse);
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

// --- Extended Message Handlers ---

async function handleGetTimerState() {
  const session = await chrome.storage.session.get(["timerState", "endTime", "duration"]);
  const { settings } = await chrome.storage.local.get("settings");
  const { focusHistory = {} } = await chrome.storage.local.get("focusHistory");

  const state = session.timerState || STATES.IDLE;
  const remaining = session.endTime ? Math.max(0, session.endTime - Date.now()) : 0;

  // Count today's completed sessions
  const today = new Date().toISOString().split("T")[0];
  const todayMinutes = focusHistory[today] || 0;
  const focusDuration = settings?.focusDuration || 25;
  const sessionCount = focusDuration > 0 ? Math.floor(todayMinutes / focusDuration) : 0;

  return {
    state,
    remaining,
    sessionCount,
    focusDuration: settings?.focusDuration || 25,
    breakDuration: settings?.breakDuration || 5
  };
}

async function handleStartTimer() {
  const { timerState } = await chrome.storage.session.get("timerState");
  const { settings } = await chrome.storage.local.get("settings");

  if (timerState === STATES.FOCUS || timerState === STATES.BREAK) {
    return { success: false, reason: "already running" };
  }

  const focusDuration = settings?.focusDuration || 25;
  await startFocus(focusDuration);
  return { success: true };
}

async function handlePauseTimer() {
  // Pause = stop the alarm but record remaining time
  const { timerState, endTime } = await chrome.storage.session.get(["timerState", "endTime"]);

  if (timerState === STATES.IDLE) {
    return { success: false, reason: "not running" };
  }

  const remaining = endTime ? Math.max(0, endTime - Date.now()) : 0;
  await chrome.alarms.clear("session-end");
  await disableBlocking();

  await chrome.storage.session.set({
    timerState: STATES.IDLE,
    endTime: null,
    pausedRemaining: remaining,
    pausedMode: timerState
  });

  chrome.action.setBadgeText({ text: "||" });
  chrome.action.setBadgeBackgroundColor({ color: "#F59E0B" });

  return { success: true, remaining };
}

async function handleGetStats() {
  const { focusHistory = {} } = await chrome.storage.local.get("focusHistory");
  const { streak = { current: 0, longest: 0 } } = await chrome.storage.local.get("streak");

  const today = new Date().toISOString().split("T")[0];
  const todayMinutes = focusHistory[today] || 0;

  // Build weekly data (last 7 days)
  const weeklyData = [];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().split("T")[0];
    weeklyData.push({
      day: dayNames[d.getDay()],
      minutes: focusHistory[key] || 0
    });
  }

  // Total sessions (estimate from total minutes)
  const { settings } = await chrome.storage.local.get("settings");
  const focusDuration = settings?.focusDuration || 25;
  const totalMinutes = Object.values(focusHistory).reduce((sum, m) => sum + m, 0);
  const totalSessions = focusDuration > 0 ? Math.floor(totalMinutes / focusDuration) : 0;

  return { todayMinutes, streak: streak.current, weeklyData, totalSessions };
}

async function handleGetSettings() {
  const { settings = {} } = await chrome.storage.local.get("settings");
  const { blockedSites = [] } = await chrome.storage.local.get("blockedSites");

  return {
    focusDuration: settings.focusDuration || 25,
    breakDuration: settings.breakDuration || 5,
    notifyEnabled: settings.notifyEnabled !== false,
    blockedSites
  };
}

async function handleAddBlockedSite(url) {
  if (!url) return { success: false };
  const { blockedSites = [] } = await chrome.storage.local.get("blockedSites");
  const domain = url.replace(/^(https?:\/\/)?(www\.)?/, "").replace(/\/.*$/, "").trim();
  if (!domain || blockedSites.includes(domain)) return { success: false, reason: "duplicate" };
  blockedSites.push(domain);
  await chrome.storage.local.set({ blockedSites });
  return { success: true, blockedSites };
}

async function handleRemoveBlockedSite(url) {
  if (!url) return { success: false };
  const { blockedSites = [] } = await chrome.storage.local.get("blockedSites");
  const filtered = blockedSites.filter(s => s !== url);
  await chrome.storage.local.set({ blockedSites: filtered });
  return { success: true, blockedSites: filtered };
}

// --- Keyboard Shortcut ---

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "start-focus") {
    const { timerState } = await chrome.storage.session.get("timerState");
    if (timerState === STATES.FOCUS) {
      await stopTimer();
    } else {
      const { settings } = await chrome.storage.local.get("settings");
      await startFocus(settings?.focusDuration || 25);
    }
  }
});
