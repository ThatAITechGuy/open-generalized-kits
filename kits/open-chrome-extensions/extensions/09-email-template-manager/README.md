# Email Template Manager

**Rank:** #7 | **Build time:** 2-3 weeks | **Launch cost:** $50 | **Price:** $4.99/mo

## Status: Not Started

## Features

### Free Tier
- Save up to 5 templates
- Basic insert into Gmail/Outlook
- Plain text templates

### Paid Tier ($4.99/mo)
- Unlimited templates
- Variables: {{name}}, {{company}}, {{date}}, custom fields
- Rich text/HTML templates
- Folder organization
- Usage analytics (which templates are used most)
- Keyboard shortcuts for quick insert
- Cross-device sync (top 20 templates)

## Supported Email Platforms
- Gmail (mail.google.com) — full support
- Outlook Web (outlook.live.com, outlook.office.com) — full support
- Yahoo Mail (mail.yahoo.com) — full support

## Architecture
- Content scripts inject into compose windows via MutationObserver
- DOM manipulation: insert template HTML into contenteditable div
- `chrome.storage.local` — template storage
- `chrome.storage.sync` — sync top 20 templates across devices

## TODOs
- [ ] Build MutationObserver compose window detection
- [ ] Build template button injection for Gmail
- [ ] Build template button injection for Outlook
- [ ] Build template button injection for Yahoo Mail
- [ ] Build template picker dropdown
- [ ] Build variable replacement engine
- [ ] Build template editor (popup/options)
- [ ] Build folder organization
- [ ] Add usage tracking
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
