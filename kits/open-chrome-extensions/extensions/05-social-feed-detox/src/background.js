// Social Feed Detox — Service Worker
// Schedule checking, platform toggles, stats tracking, content script messaging.

importScripts('../ExtPay.js');
const extpay = ExtPay('social-feed-detox');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

chrome.alarms.get("check-schedule", (existing) => {
  if (!existing) {
    chrome.alarms.create("check-schedule", { periodInMinutes: 1 });
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "check-schedule") {
    await broadcastScheduleState();
  }
});

async function broadcastScheduleState() {
  const { schedule, platformSettings = {} } = await chrome.storage.local.get(["schedule", "platformSettings"]);
  const isDetoxTime = checkSchedule(schedule);

  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: "update-detox-state",
        isDetoxTime,
        platformSettings
      });
    } catch {
      // Tab doesn't have content script
    }
  }
}

function checkSchedule(schedule) {
  if (!schedule || !schedule.enabled) return true; // Always active if no schedule
  const now = new Date();
  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const todayName = dayNames[now.getDay()];
  const days = schedule.days || [];
  if (!days.includes(todayName)) return false;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = parseTimeToMinutes(schedule.startTime || "00:00");
  const endMinutes = parseTimeToMinutes(schedule.endTime || "23:59");
  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

function parseTimeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + (m || 0);
}

// --- Stats Tracking ---

async function incrementStat(key) {
  const today = new Date().toISOString().split("T")[0];
  const { detoxStats = {} } = await chrome.storage.local.get("detoxStats");
  if (!detoxStats[today]) detoxStats[today] = { pagesClean: 0, timeSaved: 0 };
  detoxStats[today][key] = (detoxStats[today][key] || 0) + 1;
  await chrome.storage.local.set({ detoxStats });
}

// --- Message Handlers ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "get-detox-state":
      handleGetDetoxState().then(sendResponse);
      return true;

    case "update-platform":
      handleUpdatePlatform(message.platform, message.enabled).then(sendResponse);
      return true;

    case "update-schedule":
      handleUpdateSchedule({
        enabled: message.enabled,
        days: message.days,
        startTime: message.startTime,
        endTime: message.endTime
      }).then(sendResponse);
      return true;

    case "get-schedule-state":
      chrome.storage.local.get(["schedule"]).then(({ schedule }) => {
        sendResponse({ isDetoxTime: checkSchedule(schedule) });
      });
      return true;

    case "toggle-platform":
      // Legacy support
      handleUpdatePlatform(message.platform, message.enabled).then(sendResponse);
      return true;

    case "feed-cleaned":
      incrementStat("pagesClean");
      sendResponse({ success: true });
      return false;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

async function handleGetDetoxState() {
  const { platformSettings = {} } = await chrome.storage.local.get("platformSettings");
  const { schedule } = await chrome.storage.local.get("schedule");
  const { detoxStats = {} } = await chrome.storage.local.get("detoxStats");

  const today = new Date().toISOString().split("T")[0];
  const todayStats = detoxStats[today] || { pagesClean: 0, timeSaved: 0 };

  // Default platform states
  const platforms = {
    youtube: platformSettings.youtube?.enabled !== false,
    twitter: platformSettings.twitter?.enabled !== false,
    facebook: platformSettings.facebook?.enabled ?? false,
    reddit: platformSettings.reddit?.enabled ?? false,
    instagram: platformSettings.instagram?.enabled ?? false,
    linkedin: platformSettings.linkedin?.enabled ?? false
  };

  return {
    platforms,
    schedule: schedule || { enabled: false, days: ["monday","tuesday","wednesday","thursday","friday"], startTime: "09:00", endTime: "17:00" },
    stats: todayStats,
    isDetoxTime: checkSchedule(schedule)
  };
}

async function handleUpdatePlatform(platform, enabled) {
  const { platformSettings = {} } = await chrome.storage.local.get("platformSettings");
  platformSettings[platform] = platformSettings[platform] || {};
  platformSettings[platform].enabled = enabled;
  await chrome.storage.local.set({ platformSettings });
  await broadcastScheduleState();
  return { success: true };
}

async function handleUpdateSchedule(schedule) {
  await chrome.storage.local.set({ schedule });
  await broadcastScheduleState();
  return { success: true };
}
