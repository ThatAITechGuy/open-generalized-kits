// Color Picker — Service Worker
// Keyboard shortcut handler.

importScripts('../ExtPay.js');
const extpay = ExtPay('color-picker-palette');
extpay.startBackground();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "pick-color") {
    // EyeDropper can only be triggered from a user gesture in a visible context.
    // Opening popup is the best we can do from background.
    chrome.action.openPopup();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'open-payment-page') {
    extpay.openPaymentPage();
    return;
  }
});
