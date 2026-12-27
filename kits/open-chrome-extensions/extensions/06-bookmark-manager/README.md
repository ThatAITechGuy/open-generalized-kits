# Smart Bookmark Manager & Deduplicator

**Rank:** #3 | **Build time:** 1.5-2 weeks | **Launch cost:** $50 | **Price:** $9.99 one-time

## Status: Not Started

## Features

### Free Tier
- View duplicate bookmarks
- Basic search across bookmarks
- Bookmark count stats

### Paid Tier ($9.99 one-time)
- One-click bulk deduplication
- Dead link scanner (HTTP HEAD checks)
- Auto-organize into folders by domain
- Tag system (stored in extension storage)
- Fuzzy search with Fuse.js
- Bulk edit/move/delete
- Export as HTML, JSON, Markdown
- Import from other browsers

## Architecture
- `chrome.bookmarks` API — full read/write access to bookmark tree
- `fetch()` HEAD requests — dead link detection
- Fuse.js (~25KB) — client-side fuzzy search
- `chrome.storage.local` — tags, custom metadata, settings

## TODOs
- [ ] Build bookmark tree reader and flattener
- [ ] Build URL normalizer and dedup engine
- [ ] Build dead link checker with batch processing
- [ ] Build fuzzy search with Fuse.js
- [ ] Build auto-categorization rules
- [ ] Build popup UI (quick actions)
- [ ] Build full manager page (options.html)
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
