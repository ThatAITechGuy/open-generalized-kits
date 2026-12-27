// Social Feed Detox — YouTube Content Script
// Hides home feed, Shorts shelf, and recommended sidebar.

let isActive = false;
let styleEl = null;

const YOUTUBE_HIDE_CSS = `
  /* Home feed */
  ytd-rich-grid-renderer,
  ytd-browse[page-subtype="home"] #contents {
    display: none !important;
  }

  /* Shorts shelf */
  ytd-rich-shelf-renderer[is-shorts],
  ytd-reel-shelf-renderer {
    display: none !important;
  }

  /* Recommended sidebar on watch page */
  #related.ytd-watch-flexy,
  #secondary #related {
    display: none !important;
  }

  /* Replacement message */
  ytd-browse[page-subtype="home"]::after {
    content: "Feed hidden — stay focused!";
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 300px;
    font-size: 20px;
    color: #888;
    font-family: "YouTube Sans", Roboto, sans-serif;
  }
`;

function activate() {
  if (styleEl) return;
  isActive = true;
  styleEl = document.createElement("style");
  styleEl.id = "social-feed-detox-youtube";
  styleEl.textContent = YOUTUBE_HIDE_CSS;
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
    const ytSettings = message.platformSettings?.youtube;
    if (message.isDetoxTime && ytSettings?.enabled !== false) {
      activate();
    } else {
      deactivate();
    }
  }
});

// Initialize: check settings on load
chrome.storage.local.get(["platformSettings", "schedule"]).then(({ platformSettings, schedule }) => {
  const ytSettings = platformSettings?.youtube;
  if (ytSettings?.enabled !== false) {
    activate(); // Active by default
  }
});
