# Social Media Feed Detox

**Rank:** #4 | **Build time:** 2 weeks | **Launch cost:** $50 | **Price:** $2.49/mo

## Status: Not Started

## Features

### Free Tier
- Hide YouTube home feed and Shorts
- Hide feed on 1 additional platform
- Basic on/off toggle

### Paid Tier ($2.49/mo)
- All 6 platforms: YouTube, Twitter/X, Facebook, Reddit, Instagram, LinkedIn
- Schedule mode (allow feeds during lunch, after work hours)
- Keyword filtering (hide posts containing specific words)
- Gradual detox mode (reduce feed by 25% per week)
- "Time saved" statistics
- Custom replacement messages

## Supported Platforms & Selectors
- YouTube: Home feed, Shorts shelf, recommended sidebar
- Twitter/X: Home timeline, trending sidebar
- Facebook: News feed
- Reddit: Home feed (new + old Reddit)
- Instagram: Home feed, Reels
- LinkedIn: Main feed

## Architecture
- Content scripts per platform (injected at document_start for instant hiding)
- CSS injection for feed hiding (no flash of content)
- MutationObserver for dynamically loaded content
- `chrome.alarms` for schedule management
- `chrome.storage.local` for settings, schedule, stats

## Maintenance Note
Social media platforms change DOM frequently. Budget 2-4 hrs/month for selector updates.
Facebook is worst (obfuscated classes). Use role/data attributes where possible.

## TODOs
- [ ] Build content scripts for all 6 platforms
- [ ] Implement MutationObserver for dynamic content
- [ ] Build schedule system
- [ ] Build keyword filter
- [ ] Build popup with per-platform toggles
- [ ] Build options with schedule config and stats
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
