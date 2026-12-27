// Page Change Monitor — Content Script
// Handles element selector UI for picking page elements to monitor.

let selectorMode = false;
let highlightedEl = null;
let overlay = null;

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "start-selector") {
    startSelectorMode();
    sendResponse({ success: true });
  }
  if (message.type === "stop-selector") {
    stopSelectorMode();
    sendResponse({ success: true });
  }
});

function startSelectorMode() {
  selectorMode = true;

  // Create overlay for highlighting
  overlay = document.createElement("div");
  overlay.id = "pcm-overlay";
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
    z-index: 2147483647; cursor: crosshair;
    pointer-events: none;
  `;
  document.body.appendChild(overlay);

  document.addEventListener("mouseover", onHover, true);
  document.addEventListener("click", onSelect, true);
  document.addEventListener("keydown", onEscape, true);
}

function stopSelectorMode() {
  selectorMode = false;
  document.removeEventListener("mouseover", onHover, true);
  document.removeEventListener("click", onSelect, true);
  document.removeEventListener("keydown", onEscape, true);
  if (highlightedEl) {
    highlightedEl.style.outline = "";
  }
  if (overlay) {
    overlay.remove();
    overlay = null;
  }
}

function onHover(e) {
  if (!selectorMode) return;

  // Remove highlight from previous element
  if (highlightedEl) {
    highlightedEl.style.outline = "";
  }

  // Highlight current element
  highlightedEl = e.target;
  highlightedEl.style.outline = "3px solid #4f46e5";
}

function onSelect(e) {
  if (!selectorMode) return;
  e.preventDefault();
  e.stopPropagation();

  const selector = generateSelector(e.target);

  // Send selected element info back to popup/background
  chrome.runtime.sendMessage({
    type: "element-selected",
    selector: selector,
    preview: e.target.textContent.substring(0, 200).trim()
  });

  stopSelectorMode();
}

function onEscape(e) {
  if (e.key === "Escape") {
    stopSelectorMode();
  }
}

// Generate a unique CSS selector for an element
function generateSelector(el) {
  if (el.id) return `#${el.id}`;

  const path = [];
  let current = el;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      selector = `#${current.id}`;
      path.unshift(selector);
      break;
    }

    if (current.className && typeof current.className === "string") {
      const classes = current.className.trim().split(/\s+/)
        .filter(c => !c.match(/^(js-|is-|has-|hover|active|focus)/))
        .slice(0, 2);
      if (classes.length > 0) {
        selector += "." + classes.join(".");
      }
    }

    // Add nth-child if needed for uniqueness
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        s => s.tagName === current.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }
    }

    path.unshift(selector);
    current = current.parentElement;
  }

  return path.join(" > ");
}
