// Clipboard History Manager — Content Script
// Paste text into active element, toast notifications, clipboard monitoring.

// --- Clipboard Copy Listener ---
// Detect when user copies text and send to background for storage

document.addEventListener('copy', () => {
  setTimeout(() => {
    const selection = window.getSelection();
    const text = selection ? selection.toString() : '';
    if (text && text.trim().length > 0) {
      chrome.runtime.sendMessage({
        type: 'add-clip',
        text: text.trim(),
        source: document.title || window.location.hostname
      }).catch(() => {});
    }
  }, 50);
});

// Also listen for cut events
document.addEventListener('cut', () => {
  setTimeout(() => {
    // On cut, the selection is cleared, so we read from clipboard
    navigator.clipboard.readText().then(text => {
      if (text && text.trim().length > 0) {
        chrome.runtime.sendMessage({
          type: 'add-clip',
          text: text.trim(),
          source: document.title || window.location.hostname
        }).catch(() => {});
      }
    }).catch(() => {});
  }, 100);
});

// --- Paste Text Into Active Element ---

function pasteText(text) {
  const activeEl = document.activeElement;

  // Case 1: Standard input/textarea
  if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
    const start = activeEl.selectionStart;
    const end = activeEl.selectionEnd;
    const value = activeEl.value;
    activeEl.value = value.substring(0, start) + text + value.substring(end);
    activeEl.selectionStart = activeEl.selectionEnd = start + text.length;

    // Trigger input events so frameworks detect the change
    activeEl.dispatchEvent(new Event('input', { bubbles: true }));
    activeEl.dispatchEvent(new Event('change', { bubbles: true }));
    showToast('Pasted from clipboard history');
    return true;
  }

  // Case 2: contentEditable (Gmail, rich text editors, etc.)
  if (activeEl && activeEl.isContentEditable) {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      selection.collapseToEnd();
    } else {
      activeEl.textContent += text;
    }
    activeEl.dispatchEvent(new Event('input', { bubbles: true }));
    showToast('Pasted from clipboard history');
    return true;
  }

  // Case 3: No editable element focused — copy to clipboard instead
  navigator.clipboard.writeText(text).then(() => {
    showToast('Copied to clipboard — paste with Ctrl+V');
  }).catch(() => {
    fallbackCopy(text);
  });
  return false;
}

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.cssText = 'position:fixed;opacity:0;top:-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  showToast('Copied to clipboard — paste with Ctrl+V');
}

// --- Toast Notification ---

function showToast(message) {
  let toast = document.getElementById('chm-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'chm-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('chm-toast-show');

  // Clear any existing timeout
  if (toast._hideTimeout) clearTimeout(toast._hideTimeout);
  toast._hideTimeout = setTimeout(() => toast.classList.remove('chm-toast-show'), 2500);
}

// --- Message Handler (from background.js / popup.js) ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'paste-text') {
    const result = pasteText(message.text);
    sendResponse({ success: result });
  }
});
