// Social Feed Detox — Instagram Content Script
// Hides main feed on homepage, Explore page grid, Reels, and suggested users.
// Keeps: DMs, profile pages, individual post pages.

const PLATFORM = "instagram";
let isActive = false;
let styleEl = null;

const HIDE_CSS = `
  /* Main feed on the homepage — article elements containing posts */
  main[role="main"] article,
  /* Feed container */
  main[role="main"] div[style*="flex-direction: column"] > div > article {
    display: none !important;
  }

  /* Stories bar at the top of the feed */
  main[role="main"] div[role="menu"],
  main[role="main"] canvas + div,
  /* Stories tray uses a list structure */
  main[role="main"] ul:has(li canvas) {
    display: none !important;
  }

  /* Explore page grid — /explore path */
  body:has(a[href="/explore/"]) main[role="main"] div[style*="flex-direction: column"] > div > div:has(img),
  /* Explore grid layout */
  main[role="main"] div._aaq7,
  main[role="main"] div._aaq8 {
    display: none !important;
  }

  /* Reels section — /reels path and reels within feed */
  section:has(> main div[role="presentation"] video),
  /* Reels tab content */
  main[role="main"] div[role="presentation"]:has(video) {
    display: none !important;
  }

  /* Suggested users / "Suggested for you" panel */
  main[role="main"] div:has(> div > div > span:only-child):has(a[href*="/accounts/login"]),
  /* Sidebar "Suggestions For You" */
  aside div:has(> div > div > a[href]) {
    display: none !important;
  }

  /* "Suggested Posts" label and its following content */
  main[role="main"] div._aac4,
  main[role="main"] div:has(> span:first-child:last-child) + article {
    display: none !important;
  }

  /* Replacement message for the feed area */
  main[role="main"]::after {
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
  styleEl.id = "sfd-instagram-styles";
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
    const enabled = message.platformSettings?.[PLATFORM]?.enabled ?? false;
    const shouldBeActive = message.isDetoxTime && enabled;
    if (shouldBeActive && !isActive) activate();
    else if (!shouldBeActive && isActive) deactivate();

    // Track cleaning
    if (shouldBeActive) {
      chrome.runtime.sendMessage({ type: "feed-cleaned" });
    }
  }
});

// Init: check stored state (Instagram defaults to disabled)
chrome.storage.local.get(["platformSettings"]).then(({ platformSettings = {} }) => {
  if (platformSettings[PLATFORM]?.enabled ?? false) {
    activate();
  }
});
