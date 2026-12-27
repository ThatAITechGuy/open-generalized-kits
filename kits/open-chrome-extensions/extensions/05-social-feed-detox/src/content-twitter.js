// Social Feed Detox — Twitter/X Content Script
// Hides home timeline feed, trending sidebar, "What's happening", and "Who to follow".
// Keeps: notifications, messages, profile pages, search results.

const PLATFORM = "twitter";
let isActive = false;
let styleEl = null;

const HIDE_CSS = `
  /* Home timeline feed — primary column section containing tweets */
  [data-testid="primaryColumn"] section[role="region"],
  /* Home timeline container */
  [data-testid="primaryColumn"] div[aria-label="Timeline: Your Home Timeline"],
  [data-testid="primaryColumn"] div[aria-label="Timeline: Trending now"] {
    display: none !important;
  }

  /* Trending / "What's happening" in the sidebar */
  [data-testid="sidebarColumn"] section[aria-labelledby*="accessible-list"],
  [data-testid="sidebarColumn"] div[data-testid="trend"],
  [data-testid="sidebarColumn"] aside[aria-label="What's happening"] {
    display: none !important;
  }

  /* "Who to follow" suggestions in sidebar */
  [data-testid="sidebarColumn"] aside[aria-label="Who to follow"],
  [data-testid="sidebarColumn"] div[data-testid="UserCell"] {
    display: none !important;
  }

  /* "For You" and "Following" tab content on the home page */
  body:not([class*="search"]) [data-testid="primaryColumn"] div[data-testid="cellInnerDiv"] {
    display: none !important;
  }

  /* Replacement message for the home feed area */
  [data-testid="primaryColumn"]::after {
    content: "Feed hidden by Social Feed Detox";
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 300px;
    font-size: 20px;
    color: #888;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
`;

function activate() {
  if (styleEl) return;
  isActive = true;
  styleEl = document.createElement("style");
  styleEl.id = "sfd-twitter-styles";
  styleEl.textContent = HIDE_CSS;
  (document.head || document.documentElement).appendChild(styleEl);
}

function deactivate() {
  isActive = false;
  if (styleEl) {
    styleEl.remove();
    styleEl = null;
  }
}

// Listen for messages from background
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "update-detox-state") {
    const enabled = message.platformSettings?.[PLATFORM]?.enabled !== false;
    const shouldBeActive = message.isDetoxTime && enabled;
    if (shouldBeActive && !isActive) activate();
    else if (!shouldBeActive && isActive) deactivate();

    // Track cleaning
    if (shouldBeActive) {
      chrome.runtime.sendMessage({ type: "feed-cleaned" });
    }
  }
});

// Init: check stored state
chrome.storage.local.get(["platformSettings"]).then(({ platformSettings = {} }) => {
  if (platformSettings[PLATFORM]?.enabled !== false) {
    activate();
  }
});
