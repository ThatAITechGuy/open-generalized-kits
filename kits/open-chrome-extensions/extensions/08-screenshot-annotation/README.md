# Screenshot & Annotation Lite

**Rank:** #6 | **Build time:** 2-3 weeks | **Launch cost:** $50 | **Price:** $4.99/mo

## Status: Not Started

## Features

### Free Tier
- Capture visible viewport
- Basic crop
- Copy to clipboard
- Download as PNG

### Paid Tier ($4.99/mo)
- Full-page capture (scroll and stitch)
- Annotation tools: arrows, rectangles, circles, lines, text, freehand
- Blur/redact tool (pixelate sensitive info)
- Screenshot history (IndexedDB)
- Custom filename template
- JPEG/PNG/WebP format options

## Architecture
- `chrome.tabs.captureVisibleTab()` — viewport capture
- Content script scroll + background stitch — full-page capture
- OffscreenCanvas — image stitching
- HTML5 Canvas 2D API — annotation editor
- `getImageData/putImageData` — blur/pixelation
- IndexedDB — screenshot history (binary blobs)
- `chrome.downloads` — save to disk
- `navigator.clipboard.write()` — copy PNG to clipboard

## TODOs
- [ ] Build viewport capture
- [ ] Build scroll-and-stitch for full-page capture
- [ ] Build Canvas annotation editor (arrows, shapes, text, blur)
- [ ] Build editor page (editor.html)
- [ ] Build clipboard and download export
- [ ] Build IndexedDB screenshot history
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
