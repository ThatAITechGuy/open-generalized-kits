// Text Transformer — Service Worker (background.js)
// Context menu, keyboard shortcuts, history tracking.

importScripts('../ExtPay.js');
const extpay = ExtPay('text-transformer-pro');
extpay.startBackground();

importScripts("transforms.js");

// --- Context Menu Setup ---

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }

  chrome.contextMenus.create({
    id: "text-transform",
    title: "Text Transform",
    contexts: ["selection"]
  });

  // Build menus from TRANSFORMS registry
  const groups = {};
  for (const [id, t] of Object.entries(TRANSFORMS)) {
    if (!groups[t.group]) groups[t.group] = [];
    groups[t.group].push({ id, ...t });
  }

  const groupLabels = {
    case: "Case Transforms",
    text: "Text Operations",
    encode: "Encode / Decode",
    json: "JSON",
    extract: "Extract",
    hash: "Hash"
  };

  for (const [group, transforms] of Object.entries(groups)) {
    chrome.contextMenus.create({
      id: `group-${group}`,
      parentId: "text-transform",
      title: groupLabels[group] || group,
      contexts: ["selection"]
    });

    for (const t of transforms) {
      chrome.contextMenus.create({
        id: t.id,
        parentId: `group-${group}`,
        title: t.free ? t.label : `${t.label} ★`,
        contexts: ["selection"]
      });
    }
  }

  // Add separator and "Replace in place" toggle
  chrome.contextMenus.create({
    id: "separator-1",
    parentId: "text-transform",
    type: "separator",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "replace-in-place",
    parentId: "text-transform",
    title: "Replace selected text (editable fields)",
    contexts: ["selection"],
    type: "checkbox",
    checked: true
  });
});

// --- Context Menu Click Handler ---

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "replace-in-place") return; // Toggle handled by Chrome

  const text = info.selectionText;
  if (!text || !TRANSFORMS[info.menuItemId]) return;

  // Check premium gate
  if (!FREE_TRANSFORMS.has(info.menuItemId)) {
    try {
      const user = await extpay.getUser();
      if (!user.paid) {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "icons/icon128.png",
          title: "PRO Feature",
          message: `"${TRANSFORMS[info.menuItemId].label}" requires PRO. Click the extension icon to upgrade.`
        });
        return;
      }
    } catch {
      return;
    }
  }

  let result;
  if (info.menuItemId === "sha256" || info.menuItemId === "md5") {
    result = await applyTransformAsync(info.menuItemId, text);
  } else {
    result = applyTransform(info.menuItemId, text);
  }

  // Check if "replace in place" is toggled
  const replaceChecked = info.checked !== undefined ? info.checked : true;

  // Try to replace in place first, fallback to clipboard
  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: "transform-result",
      text: result,
      replaceInPlace: replaceChecked,
      transformId: info.menuItemId
    });
  } catch {
    // Content script not loaded
  }

  // Save to history
  await saveHistory(info.menuItemId, text, result);

  // Notification
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: info.menuItemId === "wordcount" ? "Text Stats" : "Transformed",
    message: result.substring(0, 200)
  });
});

// --- Keyboard Shortcut Handler ---

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => window.getSelection()?.toString() || ""
  });

  const selectedText = result?.result;
  if (!selectedText) return;

  let transformId;
  if (command === "transform-uppercase") transformId = "uppercase";
  else if (command === "transform-lowercase") transformId = "lowercase";
  else return;

  const transformed = applyTransform(transformId, selectedText);

  await chrome.tabs.sendMessage(tab.id, {
    type: "transform-result",
    text: transformed,
    replaceInPlace: true,
    transformId
  });

  await saveHistory(transformId, selectedText, transformed);
});

// --- History ---

async function saveHistory(transformId, input, output) {
  const { history = [] } = await chrome.storage.local.get("history");
  history.unshift({
    id: transformId,
    label: TRANSFORMS[transformId]?.label || transformId,
    input: input.substring(0, 500),
    output: output.substring(0, 500),
    timestamp: Date.now()
  });
  if (history.length > 50) history.length = 50;
  await chrome.storage.local.set({ history });
}

// --- Message Handlers (from popup) ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "get-history") {
    chrome.storage.local.get(["history"]).then(({ history = [] }) => {
      sendResponse({ history });
    });
    return true;
  }
  if (message.type === "clear-history") {
    chrome.storage.local.set({ history: [] }).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
  if (message.type === "save-history") {
    saveHistory(message.transformId, message.input, message.output).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});
