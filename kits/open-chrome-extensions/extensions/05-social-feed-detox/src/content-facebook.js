// Social Feed Detox — Facebook Content Script
// Hides news feed, stories, suggested posts, and "People you may know".
// Keeps: groups, messages, marketplace, profile pages, notifications.

const PLATFORM = "facebook";
let isActive = false;
let styleEl = null;

const HIDE_CSS = `
  /* Main news feed container — role="feed" is Facebook's primary feed region */
  [role="feed"] {
    display: none !important;
  }

  /* Individual feed unit pagelets */
  div[data-pagelet="FeedUnit"],
  div[data-pagelet="FeedUnit_0"],
  div[data-pagelet="FeedUnit_1"],
  div[data-pagelet="FeedUnit_2"],
  div[data-pagelet="FeedUnit_3"],
  div[data-pagelet="FeedUnit_4"] {
    display: none !important;
  }

  /* Stories section at the top of the feed */
  div[data-pagelet="Stories"],
  div[aria-label="Stories"] {
    display: none !important;
  }

  /* "People you may know" card */
  div[data-pagelet="PeopleYouMayKnow"],
  div[data-pagelet="RightRailPeopleYouMayKnow"] {
    display: none !important;
  }

  /* Suggested posts / "Suggested for you" */
  div[data-pagelet="SuggestedPosts"],
  span:has(> span:only-child > span:only-child[dir="auto"]):has(a[role="link"]) {
    /* Broader fallback: hide cards that look like suggestions */
  }

  /* Reels section */
  div[data-pagelet="Reels"],
  div[aria-label="Reels"] {
    display: none !important;
  }

  /* Right column "Suggested" sections */
  div[data-pagelet="RightColumn"] div[data-visualcompletion="ignore-dynamic"] {
    display: none !important;
  }

  /* Replacement message for the feed area */
  div[data-pagelet="LeftRail"] ~ div[role="main"]::after,
  div[role="main"]::after {
    content: "Feed hidden by Social Feed Detox";
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 300px;
    font-size: 20px;
    color: #888;
    font-family: Helvetica, Arial, sans-serif;
  }
`;

function activate() {
  if (styleEl) return;
  isActive = true;
  styleEl = document.createElement("style");
  styleEl.id = "sfd-facebook-styles";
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

// Init: check stored state (Facebook defaults to disabled)
chrome.storage.local.get(["platformSettings"]).then(({ platformSettings = {} }) => {
  if (platformSettings[PLATFORM]?.enabled ?? false) {
    activate();
  }
});
