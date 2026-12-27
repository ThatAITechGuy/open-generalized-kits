# Open Chrome & Firefox MV3 Productivity Extensions Kit (15 Free Offline Tools)

Clean-room generalized and privacy-hardened open-source release of **15 complete Manifest V3 browser extensions** for everyday teams, writers, SEO/content operators, researchers, and developers.

## Privacy & Open-Source Improvements Over Original Private Portfolio
- **100% Free & Local-First:** Replaced external ExtensionPay paywall network scripts with a zero-network MIT open shim (`ExtPay.js`) and removed `https://extensionpay.com/*` content-script host permissions from every `manifest.json` and `manifest-firefox.json`.
- **Zero Business-Strategy Clutter:** Excluded internal acquisition, pricing, and store-marketing plans; ships clean loadable unpacked extensions only.
- **Automated MV3 + JS Syntax Gate (`verify_extensions.py`):** Verifies Manifest V3 compliance, zero external paywall URLs, and clean JavaScript syntax across all 60 extension scripts.

## All 15 Included Manifest V3 Extensions

| Folder | Extension | Description |
|---|---|---|
| `01-text-transformer` | **Text Case Converter & Formatter Tool** | Convert text case instantly: UPPERCASE, lowercase, Title Case, camelCase, snake_case, and 30+ transforms. Right-click or shortcut. |
| `02-color-picker` | **__MSG_appName__** | __MSG_appDescription__ |
| `03-page-change-monitor` | **Page Monitor - Website Change & Price Alert** | Monitor any webpage for changes and get notified. Track price drops, stock updates, job posts, content changes. Auto-check. |
| `04-focus-timer` | **Pomodoro Focus Timer & Website Blocker** | Pomodoro timer with automatic website blocking. Block distracting sites during focus sessions. Track productivity with weekly stats. |
| `05-social-feed-detox` | **News Feed Blocker - Hide Social Media Feeds** | Block and hide feeds on YouTube, Twitter/X, Facebook, Instagram, Reddit, LinkedIn. Stop scrolling, stay focused. Schedule. |
| `06-bookmark-manager` | **Bookmark Manager - Duplicate & Dead Link Fix** | Find duplicate bookmarks, detect dead links, and search all bookmarks instantly. Bulk cleanup, organize folders, and export. |
| `07-tab-session-manager` | **Tab Manager - Save & Restore Tab Sessions** | Save open tabs as sessions and restore them with one click. Auto-save protects against crashes. Search, group, and manage all tabs. |
| `08-screenshot-annotation` | **Screenshot Capture & Annotate - Screen Grab** | Capture full page or visible area screenshots. Annotate with arrows, text, shapes, and blur. Copy to clipboard or download as PNG. |
| `09-email-template-manager` | **Email Templates for Gmail & Outlook - Quick** | Save and insert email templates in Gmail and Outlook with one click. Use variables like {{name}}. Canned responses for sales. |
| `10-blog-seo-analyzer` | **SEO Checker & On-Page SEO Analyzer** | Analyze any page for SEO: meta tags, headings, keyword density, image alt text, readability score. Works on WordPress, Medium, more. |
| `11-readability-mode` | **Reader Mode - Clean Reading View for Web** | Reader view that strips ads, popups, and clutter from articles. Customize fonts, themes, and spacing. Distraction-free reading mode. |
| `12-clipboard-history` | **Clipboard History - Copy Paste Manager** | Save clipboard history automatically. Search, pin, and organize copied text. Paste from history with a shortcut. Never lose a copy. |
| `13-json-viewer` | **JSON Viewer Formatter & Editor - Beautifier** | Auto-format JSON in browser with syntax highlighting. Tree view, search, copy paths, collapse/expand. JSON beautifier & editor. |
| `14-quick-notes` | **Quick Notes - Sticky Notes & Web Notepad** | Take quick notes per website or use the global notepad. Sticky notes with markdown support. Sync across tabs. Lightweight. |
| `15-cookie-manager` | **Cookie Editor & Manager - View Edit Delete** | View, edit, and delete cookies for any site. Manage localStorage and sessionStorage. Export cookie data. Essential developer tool. |

## Load Any Extension Locally (Chrome / Edge / Brave)
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select any folder inside `extensions/` (e.g., `extensions/01-text-transformer`).
3. Run the automated verification suite anytime:
   ```bash
   python3 kits/open-chrome-extensions/verify_extensions.py
   ```

*License: MIT · Part of [`ThatAITechGuy/open-generalized-kits`](https://github.com/ThatAITechGuy/open-generalized-kits)*
