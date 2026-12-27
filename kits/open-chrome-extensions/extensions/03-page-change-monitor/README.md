# Page Change Monitor & Price Tracker

**Rank:** #1 | **Build time:** 2-3 weeks | **Launch cost:** $50 | **Price:** $4.99/mo

## Status: Not Started

## Features

### Free Tier
- Monitor up to 3 pages
- 30-minute minimum check interval
- Basic change notifications
- Last 5 change history entries

### Paid Tier ($4.99/mo)
- Unlimited pages
- 1-minute check intervals
- Keyword-specific alerts ("notify me only when price changes")
- Visual diff viewer (highlight what changed)
- Full change history with snapshots
- Export history as CSV/JSON
- Custom notification sounds

## Architecture
- `chrome.alarms` — schedule periodic page checks
- `fetch()` — retrieve page HTML from service worker
- Web Crypto API — SHA-256 hash for change detection
- diff-match-patch library — compute text diffs (~10KB)
- `chrome.notifications` — alert user on changes
- `chrome.storage.local` — store pages, hashes, snapshots, settings
- Content script — visual element selector (user clicks to pick what to monitor)

## Key Competitors
- Distill.io: $15-35/mo (cloud-based) — 500k+ users
- Visualping: $10-14/mo — cloud-required
- Our advantage: $4.99/mo, runs locally, no cloud dependency

## TODOs
- [ ] Build alarm-based page checking engine
- [ ] Build hash comparison and diff engine
- [ ] Build visual element selector (content script)
- [ ] Build popup dashboard (monitored pages, status, history)
- [ ] Build diff viewer UI
- [ ] Add ExtensionPay integration
- [ ] Handle edge cases: CORS, redirects, dynamic content, rate limiting
- [ ] Create icons and screenshots
- [ ] Write CWS listing (keyword-optimized)
- [ ] Product Hunt launch page
- [ ] Submit to CWS + AMO
