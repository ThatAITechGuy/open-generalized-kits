# Blog SEO Analyzer

**Rank:** #9 | **Build time:** 2 weeks | **Launch cost:** $50 | **Price:** $3.99/mo

## Status: Not Started

## Features

### Free Tier
- Overall SEO score (0-100)
- Basic checks: title length, meta description, H1 count
- 3 analyses per day

### Paid Tier ($3.99/mo)
- Unlimited analyses
- Detailed breakdown: heading hierarchy, keyword density chart, link analysis
- Readability score (Flesch-Kincaid grade level)
- Image alt text audit
- Actionable suggestions ("Add 2 more internal links", "Shorten your title")
- Historical score tracking
- PDF export of SEO report (for clients)

## Works On Every Platform
Medium, Substack, Ghost, WordPress, Notion (Super.so), Webflow,
Shopify Blog, Squarespace, Wix, LinkedIn Articles, Dev.to, Hashnode,
and literally any webpage with text content.

## Architecture
- Content script reads DOM: title, meta tags, headings, images, links, body text
- Pure JavaScript analysis: Flesch-Kincaid formula, word frequency, heading hierarchy
- No API calls — everything computed client-side
- `chrome.storage.local` — analysis history, settings

## SEO Checks (All Client-Side)
1. Title tag: length (30-60 chars ideal), keyword presence
2. Meta description: exists, length (120-160 chars ideal)
3. H1-H6 structure: exactly 1 H1, proper hierarchy
4. Word count: thin content warning (<300), ideal range
5. Readability: Flesch-Kincaid score and grade level
6. Image alt tags: count missing, percentage
7. Internal/external links: count, ratio, broken detection
8. URL structure: length, keywords
9. Keyword density: top 20 words, density percentages
10. Open Graph tags: og:title, og:description, og:image

## TODOs
- [ ] Build content script DOM analysis engine
- [ ] Implement Flesch-Kincaid readability scoring
- [ ] Build keyword density analyzer
- [ ] Build heading hierarchy checker
- [ ] Build link analysis (internal/external/broken)
- [ ] Build image alt text auditor
- [ ] Build popup with SEO score dashboard
- [ ] Build detailed breakdown view
- [ ] Build suggestion engine
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
