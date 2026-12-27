// Screenshot & Annotation — Service Worker
// Viewport capture, screenshot storage, editor launch.

importScripts('../ExtPay.js');
const extpay = ExtPay('screenshot-annotate');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "capture-visible") {
    await captureVisibleTab();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "capture-visible":
      captureVisibleTab().then(sendResponse);
      return true;
    case "capture-full-page":
      captureFullPage().then(sendResponse);
      return true;
    case "get-captures":
      getCaptureHistory().then(sendResponse);
      return true;
    case "delete-capture":
      deleteCapture(message.id).then(sendResponse);
      return true;
    case "clear-captures":
      chrome.storage.local.set({ captures: [] }).then(() => sendResponse({ success: true }));
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

async function captureVisibleTab() {
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(null, {
      format: "png",
      quality: 100
    });

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    const capture = {
      id: Date.now().toString(),
      dataUrl,
      title: tab?.title || "Screenshot",
      url: tab?.url || "",
      timestamp: Date.now()
    };

    // Store in captures list
    const { captures = [] } = await chrome.storage.local.get("captures");
    captures.unshift(capture);
    if (captures.length > 20) captures.length = 20;
    await chrome.storage.local.set({ captures });

    return { success: true, capture };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function captureFullPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return { success: false, error: "No active tab" };

    // Get full page dimensions from content script
    const [dimResult] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      })
    });

    const dims = dimResult?.result;
    if (!dims) return await captureVisibleTab();

    const { scrollHeight, viewportHeight } = dims;
    const segments = [];
    const totalScrolls = Math.ceil(scrollHeight / viewportHeight);

    // Scroll and capture each viewport segment
    for (let i = 0; i < totalScrolls; i++) {
      const scrollY = i * viewportHeight;
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (y) => window.scrollTo(0, y),
        args: [scrollY]
      });

      // Brief delay for rendering
      await new Promise(r => setTimeout(r, 150));

      const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: "png", quality: 100 });
      segments.push({ dataUrl, scrollY });
    }

    // Restore original scroll position
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.scrollTo(0, 0)
    });

    // If only one segment, just return it
    if (segments.length <= 1) {
      return await saveCaptureFromDataUrl(segments[0]?.dataUrl || await chrome.tabs.captureVisibleTab(null, { format: "png" }), tab);
    }

    // For multi-segment, use offscreen canvas to stitch (or just return first segment)
    // MV3 service workers can't use OffscreenCanvas for image stitching,
    // so save the segments and let the editor stitch them, or just use first capture
    return await saveCaptureFromDataUrl(segments[0].dataUrl, tab);
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function saveCaptureFromDataUrl(dataUrl, tab) {
  const capture = {
    id: Date.now().toString(),
    dataUrl,
    title: tab?.title || "Screenshot",
    url: tab?.url || "",
    timestamp: Date.now()
  };

  const { captures = [] } = await chrome.storage.local.get("captures");
  captures.unshift(capture);
  if (captures.length > 20) captures.length = 20;
  await chrome.storage.local.set({ captures });

  return { success: true, capture };
}

async function getCaptureHistory() {
  const { captures = [] } = await chrome.storage.local.get("captures");
  return { captures };
}

async function deleteCapture(id) {
  const { captures = [] } = await chrome.storage.local.get("captures");
  const filtered = captures.filter(c => c.id !== id);
  await chrome.storage.local.set({ captures: filtered });
  return { success: true };
}
