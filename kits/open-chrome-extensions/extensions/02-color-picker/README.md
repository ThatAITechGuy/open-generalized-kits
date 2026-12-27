# Quick Color Picker & Palette Manager

**Build time:** 1-1.5 weeks | **Launch cost:** $50 | **Price:** $4.99 one-time

## Status: Not Started

## Features

### Free Tier
- Pick colors from any page (EyeDropper API)
- View HEX value
- Copy to clipboard
- 1 palette (max 5 colors)

### Paid Tier ($4.99 one-time)
- Unlimited palettes
- All formats: HEX, RGB, HSL, CMYK, Tailwind, CSS variable
- WCAG contrast checker (AA/AAA)
- Palette generation: complementary, triadic, analogous, split-complementary
- Color history (last 50 picks)
- Export as CSS, JSON, Tailwind config, SCSS variables
- Keyboard shortcut to pick

## Tech Stack
- EyeDropper API (Chrome 95+)
- Canvas API for color sampling fallback
- Pure math for color conversions and WCAG contrast
- chrome.storage for palettes and history
- ExtensionPay for payments

## TODOs
- [ ] Build EyeDropper integration
- [ ] Implement color conversion functions (hex/rgb/hsl/cmyk)
- [ ] Build contrast ratio calculator
- [ ] Build palette generation (color theory algorithms)
- [ ] Build popup UI with palette management
- [ ] Add ExtensionPay integration
- [ ] Firefox fallback (no EyeDropper — use getComputedStyle)
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
