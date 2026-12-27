// Social Feed Detox — LinkedIn Content Script
// Hides main feed, "People you may know", promoted posts, and news sidebar.
// Keeps: messaging, jobs, profile pages, company pages.

const PLATFORM = "linkedin";
let isActive = false;
let styleEl = null;

const HIDE_CSS = `
  /* Main feed container — scaffold layout main content */
  .scaffold-layout__main .feed-shared-update-v2,
  /* Individual feed update cards */
  main .feed-shared-update-v2,
  /* Feed container list */
  .scaffold-layout__main div.scaffold-finite-scroll__content > div,
  main div.scaffold-finite-scroll__content > div {
    display: none !important;
  }

  /* Feed sort controls and "Start a post" box */
  .scaffold-layout__main .feed-shared-update-v2__description-wrapper,
  .share-box-feed-entry__top-bar {
    display: none !important;
  }

  /* Promoted / sponsored posts — data attribute for sponsored creatives */
  [data-id*="urn:li:sponsoredCreative"],
  [data-id*="urn:li:activity"][data-sponsored="true"],
  /* "Promoted" label container */
  .feed-shared-actor__sub-description:has(span.feed-shared-actor__description--promoted),
  .update-components-actor__sub-description:has(span:has(> .t-12)) {
    display: none !important;
  }

  /* "People you may know" / "Grow your network" card */
  .scaffold-layout__aside div[data-view-name="pymk-card"],
  .scaffold-layout__aside artdeco-card:has(button[aria-label*="Connect"]),
  /* PYMK section in feed */
  main div[data-view-name="pymk-feed-card"],
  main .feed-follows-module {
    display: none !important;
  }

  /* News sidebar / "LinkedIn News" */
  .scaffold-layout__aside .news-module,
  .scaffold-layout__aside div[data-view-name="news-module"],
  .scaffold-layout__aside section:has(h2:has(a[href*="news"])),
  /* Today's news and articles panel */
  aside artdeco-card:has(.news-module) {
    display: none !important;
  }

  /* Right sidebar ad units */
  .scaffold-layout__aside .ad-banner-container,
  .scaffold-layout__aside .ads-container {
    display: none !important;
  }

  /* "Suggested" posts section */
  .scaffold-layout__main .feed-shared-discovery-card,
  .scaffold-layout__main .feed-follows-feed-update {
    display: none !important;
  }

  /* Replacement message for the feed area */
  .scaffold-layout__main::after {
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
  styleEl.id = "sfd-linkedin-styles";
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

// Init: check stored state (LinkedIn defaults to disabled)
chrome.storage.local.get(["platformSettings"]).then(({ platformSettings = {} }) => {
  if (platformSettings[PLATFORM]?.enabled ?? false) {
    activate();
  }
});
