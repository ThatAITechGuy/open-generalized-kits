// Blog SEO Analyzer — Service Worker
// Triggers analysis via content script, stores history.

importScripts('../ExtPay.js');
const extpay = ExtPay('blog-seo-analyzer');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "analyze-page":
      triggerAnalysis().then(sendResponse);
      return true;

    case "save-analysis":
      saveAnalysis(message.analysis).then(sendResponse);
      return true;

    case "get-history":
      chrome.storage.local.get(["analysisHistory"]).then(({ analysisHistory = [] }) => {
        sendResponse({ history: analysisHistory });
      });
      return true;

    case "clear-history":
      chrome.storage.local.set({ analysisHistory: [] }).then(() => {
        sendResponse({ success: true });
      });
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

async function triggerAnalysis() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return { success: false, error: "No active tab" };

  try {
    const results = await chrome.tabs.sendMessage(tab.id, { type: "run-analysis" });
    if (results) {
      // Save to history
      await saveAnalysis({
        url: tab.url,
        title: tab.title,
        ...results
      });
    }
    return { success: true, results };
  } catch (err) {
    return { success: false, error: "Could not analyze this page. Make sure you're on a webpage." };
  }
}

async function saveAnalysis(analysis) {
  const { analysisHistory = [] } = await chrome.storage.local.get("analysisHistory");
  analysisHistory.unshift({
    ...analysis,
    timestamp: Date.now()
  });
  if (analysisHistory.length > 100) analysisHistory.length = 100;
  await chrome.storage.local.set({ analysisHistory });
  return { success: true };
}
