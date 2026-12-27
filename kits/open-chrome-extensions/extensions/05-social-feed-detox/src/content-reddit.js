// Social Feed Detox — Reddit Content Script
// Hides home feed, r/popular, r/all, promoted/sponsored posts, and recommended communities.
// Keeps: specific subreddit content, user profiles, search results, saved posts.

const PLATFORM = "reddit";
let isActive = false;
let styleEl = null;

const HIDE_CSS = `
  /* ===== New Reddit (www.reddit.com) ===== */

  /* Home feed posts — main content area on home, r/popular, r/all */
  body.listing-page .Post,
  body[class*="frontpage"] .Post,
  /* Shreddit (new new Reddit) home feed */
  shreddit-feed,
  main shreddit-post,
  /* Feed container on redesigned Reddit */
  div[data-testid="post-container"],
  div[data-scroller-first],
  .rpBJOHq2PR60pnwJlUyP0 {
    display: none !important;
  }

  /* Promoted / sponsored posts — data attribute for ad units */
  [data-testid="ad-container"],
  div[data-ad-creative-id],
  .promotedlink,
  shreddit-ad-post,
  /* "Promoted" label posts */
  div[data-click-id="sponsored"] {
    display: none !important;
  }

  /* Recommended / popular communities sidebar */
  div[data-testid="recommended-communities"],
  div[data-testid="popular-communities-widget"],
  .Wjwqge0GJz0jbJB1KPkXh,
  /* "Communities you may like" section */
  div[data-testid="trending-communities"] {
    display: none !important;
  }

  /* "Best of Reddit" / trending today carousel */
  div[data-testid="frontpage-best-of"],
  div[data-testid="trending-today"] {
    display: none !important;
  }

  /* ===== Old Reddit (old.reddit.com) ===== */

  /* Old Reddit home feed listing */
  body.listing-page .linklisting,
  body.listing-page #siteTable {
    display: none !important;
  }

  /* Old Reddit sponsored links */
  .sponsorlink,
  .promotedlink,
  .ad-banner {
    display: none !important;
  }

  /* Replacement message for feed area */
  body.listing-page main::after,
  body.listing-page .content[role="main"]::after,
  body[class*="frontpage"] .content[role="main"]::after {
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
  styleEl.id = "sfd-reddit-styles";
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

// Init: check stored state (Reddit defaults to disabled)
chrome.storage.local.get(["platformSettings"]).then(({ platformSettings = {} }) => {
  if (platformSettings[PLATFORM]?.enabled ?? false) {
    activate();
  }
});
