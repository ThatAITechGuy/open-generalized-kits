// Text Transformer — Content Script
// In-place replacement, floating toolbar, clipboard operations.

// --- Floating Toolbar ---

let toolbar = null;
let toolbarTimeout = null;
const TOOLBAR_QUICK_TRANSFORMS = ["uppercase", "lowercase", "titlecase", "trim"];

function createToolbar() {
  if (toolbar) return toolbar;

  toolbar = document.createElement("div");
  toolbar.id = "tt-floating-toolbar";
  toolbar.innerHTML = TOOLBAR_QUICK_TRANSFORMS.map(id => {
    const t = typeof TRANSFORMS !== "undefined" ? TRANSFORMS[id] : { label: id };
    return `<button data-tt-transform="${id}">${t?.label || id}</button>`;
  }).join("") + `<button data-tt-transform="more" class="tt-more">More...</button>`;

  document.body.appendChild(toolbar);

  toolbar.addEventListener("mousedown", (e) => {
    e.preventDefault(); // Prevent losing selection
    e.stopPropagation();
  });

  toolbar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tt-transform]");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();

    const id = btn.dataset.ttTransform;

    if (id === "more") {
      // Can't open popup programmatically in MV3; show toast instead
      showToast("Right-click selected text or click the extension icon for more transforms");
      hideToolbar();
      return;
    }

    const selection = window.getSelection();
    const text = selection?.toString();
    if (!text) return;

    const result = applyTransform(id, text);
    replaceSelection(result);
    hideToolbar();

    // Save to history
    chrome.runtime.sendMessage({
      type: "save-history",
      transformId: id,
      input: text,
      output: result
    });
  });

  return toolbar;
}

function showToolbar(x, y) {
  const tb = createToolbar();
  tb.style.display = "flex";

  // Position above selection, centered
  const tbWidth = 320;
  let left = x - tbWidth / 2;
  let top = y - 45;

  // Keep within viewport
  left = Math.max(8, Math.min(left, window.innerWidth - tbWidth - 8));
  top = Math.max(8, top);

  tb.style.left = `${left}px`;
  tb.style.top = `${top + window.scrollY}px`;
}

function hideToolbar() {
  if (toolbar) {
    toolbar.style.display = "none";
  }
}

// Show toolbar on text selection
document.addEventListener("mouseup", (e) => {
  // Don't show on toolbar itself
  if (e.target.closest("#tt-floating-toolbar")) return;

  clearTimeout(toolbarTimeout);
  toolbarTimeout = setTimeout(() => {
    const selection = window.getSelection();
    const text = selection?.toString()?.trim();

    if (text && text.length > 0 && text.length < 10000) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      showToolbar(rect.left + rect.width / 2, rect.top);
    } else {
      hideToolbar();
    }
  }, 300); // Small delay to avoid flickering
});

// Hide toolbar on click elsewhere or scroll
document.addEventListener("mousedown", (e) => {
  if (!e.target.closest("#tt-floating-toolbar")) {
    hideToolbar();
  }
});

document.addEventListener("scroll", () => hideToolbar(), { passive: true });

// --- In-Place Text Replacement ---

function replaceSelection(newText) {
  const activeEl = document.activeElement;
  const selection = window.getSelection();

  // Case 1: Standard input/textarea
  if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) {
    const start = activeEl.selectionStart;
    const end = activeEl.selectionEnd;
    const value = activeEl.value;
    activeEl.value = value.substring(0, start) + newText + value.substring(end);
    activeEl.selectionStart = start;
    activeEl.selectionEnd = start + newText.length;

    // Trigger input event so frameworks detect the change
    activeEl.dispatchEvent(new Event("input", { bubbles: true }));
    activeEl.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  // Case 2: contenteditable (Gmail, Google Docs light, Notion, rich editors)
  if (activeEl && activeEl.isContentEditable) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(document.createTextNode(newText));

    // Collapse selection to end of inserted text
    selection.collapseToEnd();

    activeEl.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  // Case 3: Non-editable text — copy to clipboard
  return copyToClipboard(newText);
}

function copyToClipboard(text) {
  return navigator.clipboard.writeText(text).then(() => {
    showToast("Copied to clipboard");
    return true;
  }).catch(() => {
    // Fallback
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.cssText = "position:fixed;opacity:0;top:-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    showToast("Copied to clipboard");
    return true;
  });
}

// --- Toast Notification ---

function showToast(message) {
  let toast = document.getElementById("tt-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "tt-toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("tt-toast-show");
  setTimeout(() => toast.classList.remove("tt-toast-show"), 2000);
}

// --- Message Handler (from background.js) ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "transform-result") {
    if (message.replaceInPlace) {
      const replaced = replaceSelection(message.text);
      if (!replaced) {
        copyToClipboard(message.text);
      }
    } else {
      copyToClipboard(message.text);
    }
    sendResponse({ success: true });
  }

  if (message.type === "copy-to-clipboard") {
    copyToClipboard(message.text).then(() => sendResponse({ success: true }));
    return true;
  }
});
