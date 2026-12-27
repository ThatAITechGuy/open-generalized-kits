# Text Transformer & Formatter

**Build time:** 3-5 days | **Launch cost:** $30 | **Price:** $2.99 one-time

## Status: Core Code Complete

## What Makes This Different From Competitors

All existing text transform extensions (Convert Case, ToggleCase, Change Case) are free, basic,
and only do case conversion. We beat them on:

1. **In-place replacement** — transforms text directly in editable fields (Gmail, Google Docs, Notion, etc.) instead of just copying to clipboard
2. **Floating toolbar** — select text on any page, a mini toolbar appears with quick transforms. No right-click needed.
3. **Live preview** — type in the popup, see all transform results update in real-time
4. **Transform chaining** — stack multiple transforms in sequence (e.g., Trim → lowercase → kebab-case)
5. **History** — last 50 transforms saved with one-click reuse
6. **30+ transforms** — case, encoding, JSON, extraction, hashing. Not just case conversion.
7. **Reading time** — word count includes estimated read time

## Features

### Free Tier (5 transforms)
- UPPERCASE
- lowercase
- Title Case
- Trim extra whitespace
- Word & character count (with reading time estimate)

### Paid Tier ($2.99 one-time — 30+ transforms)

**Case:** Sentence case, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, dot.case, path/case, Header-Case

**Text:** Reverse, Sort lines, Dedup lines, Remove line breaks, Number lines, Strip Markdown, ROT13

**Encode/Decode:** Base64, URL encode/decode, HTML escape/unescape

**JSON:** Prettify, Minify

**Extract:** Emails, URLs, Numbers

**Hash:** SHA-256, MD5

**Plus:** Transform chaining, full history, all keyboard shortcuts, custom regex (future)

## File Structure

```
manifest.json           MV3 manifest
src/
  transforms.js         Shared transform functions (used by all scripts)
  background.js         Service worker: context menus, shortcuts, history
  content.js            In-place replacement, floating toolbar, clipboard
  content.css           Floating toolbar + toast styles
  popup.html            Tabbed UI: Transform | Chain | History
  popup.js              Live preview, chain builder, history viewer
  popup.css             Popup styles
icons/                  Extension icons (to be created)
_locales/en/            i18n strings
```

## TODOs
- [ ] Create icons (16, 32, 48, 128px)
- [ ] Test on: Google Docs, Gmail, Notion, GitHub, Stack Overflow, Reddit
- [ ] Add ExtensionPay integration (replace TODO stubs)
- [ ] Test Firefox compatibility (webextension-polyfill)
- [ ] Write CWS listing copy
- [ ] Take 5 screenshots with feature callouts
- [ ] Create Carrd landing page
- [ ] Localize CWS listing to 10+ languages
- [ ] Submit to Chrome Web Store
- [ ] Submit to Firefox AMO

## Future Updates (V1.1+)
- Custom regex find & replace
- Saved transform presets / favorites
- Diff viewer (compare two texts)
- CSV ↔ JSON conversion
- Lorem ipsum generator
