// Email Template Manager — Service Worker
// Template CRUD, variable management, usage tracking.

importScripts('../ExtPay.js');
const extpay = ExtPay('email-template-mgr');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "get-templates":
      chrome.storage.local.get(["templates"]).then(({ templates = [] }) => {
        sendResponse({ templates });
      });
      return true;

    case "save-template":
      saveTemplate(message.template).then(sendResponse);
      return true;

    case "update-template":
      updateTemplate(message.template).then(sendResponse);
      return true;

    case "delete-template":
      deleteTemplate(message.id).then(sendResponse);
      return true;

    case "track-usage":
      trackUsage(message.id).then(sendResponse);
      return true;

    case "get-variables":
      chrome.storage.local.get(["variables"]).then(({ variables = [] }) => {
        sendResponse({ variables });
      });
      return true;

    case "save-variable":
      saveVariable(message.key, message.value).then(sendResponse);
      return true;

    case "delete-variable":
      deleteVariable(message.key).then(sendResponse);
      return true;

    case "insert-template":
      insertTemplate(message.id, sender.tab).then(sendResponse);
      return true;
    case "open-payment-page":
      extpay.openPaymentPage();
      return;
  }
});

async function saveTemplate(template) {
  const { templates = [] } = await chrome.storage.local.get("templates");

  template.id = crypto.randomUUID();
  template.createdAt = Date.now();
  template.updatedAt = Date.now();
  template.usageCount = 0;
  templates.unshift(template);

  await chrome.storage.local.set({ templates });
  return { success: true, template };
}

async function updateTemplate(template) {
  const { templates = [] } = await chrome.storage.local.get("templates");
  const index = templates.findIndex(t => t.id === template.id);
  if (index !== -1) {
    templates[index] = { ...templates[index], ...template, updatedAt: Date.now() };
    await chrome.storage.local.set({ templates });
    return { success: true };
  }
  return { success: false, error: "Template not found" };
}

async function deleteTemplate(id) {
  const { templates = [] } = await chrome.storage.local.get("templates");
  const filtered = templates.filter(t => t.id !== id);
  await chrome.storage.local.set({ templates: filtered });
  return { success: true };
}

async function trackUsage(templateId) {
  const { templates = [] } = await chrome.storage.local.get("templates");
  const template = templates.find(t => t.id === templateId);
  if (template) {
    template.usageCount = (template.usageCount || 0) + 1;
    template.lastUsed = Date.now();
    await chrome.storage.local.set({ templates });
  }
  return { success: true };
}

async function saveVariable(key, value) {
  const { variables = [] } = await chrome.storage.local.get("variables");
  const index = variables.findIndex(v => v.key === key);
  if (index !== -1) {
    variables[index].value = value;
  } else {
    variables.push({ key, value });
  }
  await chrome.storage.local.set({ variables });
  return { success: true, variables };
}

async function deleteVariable(key) {
  const { variables = [] } = await chrome.storage.local.get("variables");
  const filtered = variables.filter(v => v.key !== key);
  await chrome.storage.local.set({ variables: filtered });
  return { success: true };
}

async function insertTemplate(templateId, senderTab) {
  const { templates = [] } = await chrome.storage.local.get("templates");
  const { variables = [] } = await chrome.storage.local.get("variables");
  const template = templates.find(t => t.id === templateId);
  if (!template) return { success: false, error: "Template not found" };

  // Replace variables
  let body = template.body;
  for (const { key, value } of variables) {
    body = body.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value);
  }

  // Send to active tab's content script
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: "insert-text",
        text: body
      });
    } catch {
      // No content script — copy to clipboard as fallback
      return { success: true, text: body, fallback: true };
    }
  }

  await trackUsage(templateId);
  return { success: true, text: body };
}
