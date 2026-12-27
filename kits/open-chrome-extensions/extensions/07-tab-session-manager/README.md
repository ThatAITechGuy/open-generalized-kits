# Tab Session Manager

**Rank:** #5 | **Build time:** 2-3 weeks | **Launch cost:** $50 | **Price:** $19.99 one-time

## Status: Not Started

## Features

### Free Tier
- Save up to 5 sessions manually
- Basic restore (open all tabs)
- View saved sessions

### Paid Tier ($19.99 one-time)
- Unlimited saved sessions
- Auto-save every 5 minutes (crash protection)
- Search across all saved sessions (fuzzy search)
- Tab groups preserved (names + colors)
- Restore in new window
- Keyboard shortcuts
- Side panel UI
- Export/import sessions as JSON

## Architecture
- `chrome.tabs` + `chrome.tabGroups` — capture and restore tab state
- `chrome.windows` — restore in new window
- `chrome.sidePanel` — persistent session manager UI
- `chrome.alarms` — auto-save trigger
- `chrome.storage.local` — session storage (with unlimitedStorage)
- Fuse.js — fuzzy search across sessions

## Firefox Note
No `chrome.tabGroups` on Firefox — groups saved as metadata but restored as regular tabs.
No `chrome.sidePanel` on Firefox — use `browser.sidebarAction` instead.

## TODOs
- [ ] Build session capture (tabs + groups + window state)
- [ ] Build session restore (create tabs, recreate groups)
- [ ] Build auto-save with chrome.alarms
- [ ] Build search with Fuse.js
- [ ] Build popup (quick save/restore)
- [ ] Build side panel (full session manager)
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
