// Readability Mode — Content Script
// Extracts article content and presents it in a clean reader overlay.

(function () {
  // Prevent double-injection
  if (window.__readabilityModeLoaded) return;
  window.__readabilityModeLoaded = true;

  let readerActive = false;
  let originalScrollPos = 0;
  let overlayEl = null;

  // --- Article Extraction ---

  function extractArticle() {
    const doc = document;

    // Try to find the article title
    let title = '';
    const ogTitle = doc.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      title = ogTitle.getAttribute('content') || '';
    }
    if (!title) {
      const h1 = doc.querySelector('h1');
      if (h1) title = h1.textContent.trim();
    }
    if (!title) {
      title = doc.title || '';
    }

    // Try to find author
    let author = '';
    const authorMeta = doc.querySelector('meta[name="author"], meta[property="article:author"]');
    if (authorMeta) {
      author = authorMeta.getAttribute('content') || '';
    }
    if (!author) {
      const authorEl = doc.querySelector('[rel="author"], .author, .byline, [class*="author"], [itemprop="author"]');
      if (authorEl) author = authorEl.textContent.trim();
    }

    // Try to find publish date
    let publishDate = '';
    const dateMeta = doc.querySelector('meta[property="article:published_time"], meta[name="date"], meta[name="publish_date"]');
    if (dateMeta) {
      publishDate = dateMeta.getAttribute('content') || '';
      try {
        const d = new Date(publishDate);
        if (!isNaN(d.getTime())) {
          publishDate = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        }
      } catch { /* keep raw string */ }
    }
    if (!publishDate) {
      const timeEl = doc.querySelector('time[datetime]');
      if (timeEl) {
        try {
          const d = new Date(timeEl.getAttribute('datetime'));
          if (!isNaN(d.getTime())) {
            publishDate = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
          }
        } catch { /* skip */ }
      }
    }

    // Try to find site name
    let siteName = '';
    const siteNameMeta = doc.querySelector('meta[property="og:site_name"]');
    if (siteNameMeta) {
      siteName = siteNameMeta.getAttribute('content') || '';
    }
    if (!siteName) {
      siteName = window.location.hostname.replace(/^www\./, '');
    }

    // Try to find hero image
    let heroImage = '';
    const ogImage = doc.querySelector('meta[property="og:image"]');
    if (ogImage) {
      heroImage = ogImage.getAttribute('content') || '';
    }

    // Extract main content
    const content = extractMainContent(doc);

    // Calculate reading stats
    const textContent = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const wordCount = textContent.split(/\s+/).filter(w => w.length > 0).length;
    const readingTime = Math.max(1, Math.ceil(wordCount / 238)); // Average reading speed

    return {
      title,
      author,
      publishDate,
      siteName,
      heroImage,
      content,
      wordCount,
      readingTime
    };
  }

  function extractMainContent(doc) {
    // Strategy 1: Look for semantic article elements
    const candidates = [
      doc.querySelector('article'),
      doc.querySelector('[role="article"]'),
      doc.querySelector('[itemprop="articleBody"]'),
      doc.querySelector('.post-content'),
      doc.querySelector('.article-content'),
      doc.querySelector('.entry-content'),
      doc.querySelector('.story-body'),
      doc.querySelector('.article-body'),
      doc.querySelector('main'),
      doc.querySelector('[role="main"]')
    ].filter(Boolean);

    if (candidates.length > 0) {
      // Pick the candidate with the most text content
      let best = candidates[0];
      let bestLen = getTextLength(best);

      for (let i = 1; i < candidates.length; i++) {
        const len = getTextLength(candidates[i]);
        if (len > bestLen) {
          best = candidates[i];
          bestLen = len;
        }
      }

      return cleanContent(best);
    }

    // Strategy 2: Find the div/section with the most paragraph text
    const blocks = doc.querySelectorAll('div, section');
    let bestBlock = null;
    let bestScore = 0;

    for (const block of blocks) {
      const paragraphs = block.querySelectorAll('p');
      let score = 0;

      for (const p of paragraphs) {
        const text = p.textContent.trim();
        if (text.length > 40) {
          score += text.length;
        }
      }

      // Penalize blocks with too many links (navigation-heavy)
      const links = block.querySelectorAll('a');
      const linkTextLen = Array.from(links).reduce((sum, a) => sum + (a.textContent || '').length, 0);
      const totalTextLen = (block.textContent || '').length;
      if (totalTextLen > 0) {
        const linkDensity = linkTextLen / totalTextLen;
        if (linkDensity > 0.5) score *= 0.2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestBlock = block;
      }
    }

    if (bestBlock && bestScore > 200) {
      return cleanContent(bestBlock);
    }

    // Strategy 3: Fallback — gather all paragraphs from body
    const allParagraphs = doc.querySelectorAll('body p');
    const goodParagraphs = Array.from(allParagraphs).filter(p => p.textContent.trim().length > 40);

    if (goodParagraphs.length > 0) {
      return goodParagraphs.map(p => `<p>${p.innerHTML}</p>`).join('\n');
    }

    return '<p>Could not extract article content from this page. This page may not contain a readable article.</p>';
  }

  function getTextLength(el) {
    if (!el) return 0;
    const paragraphs = el.querySelectorAll('p');
    let total = 0;
    for (const p of paragraphs) {
      total += p.textContent.trim().length;
    }
    return total;
  }

  function cleanContent(el) {
    const clone = el.cloneNode(true);

    // Remove unwanted elements
    const removeSelectors = [
      'script', 'style', 'noscript', 'iframe', 'form',
      'nav', 'footer', 'header',
      '.sidebar', '.side-bar', '[class*="sidebar"]',
      '.ad', '.ads', '.advertisement', '[class*="advert"]', '[class*="ad-"]', '[id*="ad-"]',
      '.social-share', '.share-buttons', '[class*="share"]',
      '.comments', '#comments', '.comment-section', '[class*="comment"]',
      '.related', '.related-posts', '[class*="related"]',
      '.newsletter', '[class*="newsletter"]', '[class*="subscribe"]',
      '.popup', '.modal', '[class*="popup"]', '[class*="modal"]',
      '.breadcrumb', '.breadcrumbs',
      '.navigation', '.nav-links', '.pagination',
      '.author-bio', '.author-box',
      '.tags', '.tag-list',
      '.widget', '[class*="widget"]',
      'aside',
      '[aria-hidden="true"]',
      '.hidden', '.visually-hidden',
      '[role="complementary"]',
      '[role="navigation"]',
      '[role="banner"]',
      '[data-ad]', '[data-advertisement]'
    ];

    for (const selector of removeSelectors) {
      try {
        clone.querySelectorAll(selector).forEach(el => el.remove());
      } catch { /* invalid selector, skip */ }
    }

    // Clean up remaining elements
    const allElements = clone.querySelectorAll('*');
    for (const child of allElements) {
      // Remove onclick, style attributes (keep class for some structure)
      child.removeAttribute('onclick');
      child.removeAttribute('onload');
      child.removeAttribute('style');
      child.removeAttribute('data-ad');

      // Remove empty divs/spans
      if ((child.tagName === 'DIV' || child.tagName === 'SPAN') &&
          child.children.length === 0 &&
          child.textContent.trim().length === 0) {
        child.remove();
      }
    }

    // Preserve useful elements: p, h1-h6, ul, ol, li, blockquote, pre, code, img, figure, figcaption, a, strong, em, br, table, tr, td, th, thead, tbody
    return clone.innerHTML;
  }

  // --- Reader Overlay ---

  function createReaderOverlay(article, settings) {
    const overlay = document.createElement('div');
    overlay.id = 'readability-mode-overlay';
    overlay.className = `rm-theme-${settings.theme || 'light'}`;

    const metaParts = [];
    if (article.author) metaParts.push(article.author);
    if (article.publishDate) metaParts.push(article.publishDate);
    if (article.siteName) metaParts.push(article.siteName);

    const heroHTML = article.heroImage
      ? `<div class="rm-hero"><img src="${escapeAttr(article.heroImage)}" alt="" loading="lazy"></div>`
      : '';

    overlay.innerHTML = `
      <div class="rm-progress-bar"><div class="rm-progress-fill" id="rm-progress-fill"></div></div>
      <div class="rm-toolbar">
        <div class="rm-toolbar-left">
          <span class="rm-reading-time">${article.readingTime} min read</span>
          <span class="rm-word-count">${article.wordCount.toLocaleString()} words</span>
        </div>
        <div class="rm-toolbar-right">
          <button class="rm-btn rm-btn-font" id="rm-font-toggle" title="Toggle font">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 13.5V2h4.5l1.5 4 1.5-4H14v11.5h-2V5.5l-1.5 4h-3L6 5.5v8H2z"/></svg>
          </button>
          <button class="rm-btn rm-btn-size-down" id="rm-size-down" title="Decrease font size">A-</button>
          <button class="rm-btn rm-btn-size-up" id="rm-size-up" title="Increase font size">A+</button>
          <button class="rm-btn rm-btn-theme" id="rm-theme-toggle" title="Toggle theme">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 12.5a5.5 5.5 0 0 1 0-11v11z"/></svg>
          </button>
          <button class="rm-btn rm-btn-close" id="rm-close" title="Close reader (Esc)">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"/></svg>
          </button>
        </div>
      </div>
      <div class="rm-content-wrapper" id="rm-content-wrapper">
        <article class="rm-article" id="rm-article" style="max-width:${settings.maxWidth || 700}px; font-family:${getFontStack(settings.fontFamily || 'serif')}; font-size:${settings.fontSize || 18}px; line-height:${settings.lineHeight || 1.6};">
          <header class="rm-article-header">
            <h1 class="rm-title">${escapeHTML(article.title)}</h1>
            ${metaParts.length > 0 ? `<div class="rm-meta">${escapeHTML(metaParts.join(' &middot; '))}</div>` : ''}
          </header>
          ${heroHTML}
          <div class="rm-body" id="rm-body">
            ${article.content}
          </div>
        </article>
      </div>
    `;

    return overlay;
  }

  function getFontStack(family) {
    switch (family) {
      case 'serif': return 'Georgia, "Times New Roman", serif';
      case 'sans-serif': return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      case 'monospace': return '"SF Mono", Consolas, "Courier New", monospace';
      default: return 'Georgia, "Times New Roman", serif';
    }
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // --- Reader Controls ---

  function setupReaderControls(overlay, settings) {
    const contentWrapper = overlay.querySelector('#rm-content-wrapper');
    const articleEl = overlay.querySelector('#rm-article');
    const progressFill = overlay.querySelector('#rm-progress-fill');

    // Progress bar on scroll
    contentWrapper.addEventListener('scroll', () => {
      const scrollTop = contentWrapper.scrollTop;
      const scrollHeight = contentWrapper.scrollHeight - contentWrapper.clientHeight;
      const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
      progressFill.style.width = `${Math.min(100, progress)}%`;
    });

    // Close button
    overlay.querySelector('#rm-close').addEventListener('click', () => {
      closeReader();
    });

    // Escape key
    const escHandler = (e) => {
      if (e.key === 'Escape' && readerActive) {
        closeReader();
      }
    };
    document.addEventListener('keydown', escHandler);
    overlay._escHandler = escHandler;

    // Font toggle (cycles: serif -> sans-serif -> monospace)
    const fonts = ['serif', 'sans-serif', 'monospace'];
    let fontIndex = fonts.indexOf(settings.fontFamily || 'serif');
    if (fontIndex === -1) fontIndex = 0;

    overlay.querySelector('#rm-font-toggle').addEventListener('click', () => {
      fontIndex = (fontIndex + 1) % fonts.length;
      settings.fontFamily = fonts[fontIndex];
      articleEl.style.fontFamily = getFontStack(settings.fontFamily);
      saveSettings(settings);
    });

    // Font size controls
    overlay.querySelector('#rm-size-down').addEventListener('click', () => {
      settings.fontSize = Math.max(14, (settings.fontSize || 18) - 1);
      articleEl.style.fontSize = settings.fontSize + 'px';
      saveSettings(settings);
    });

    overlay.querySelector('#rm-size-up').addEventListener('click', () => {
      settings.fontSize = Math.min(24, (settings.fontSize || 18) + 1);
      articleEl.style.fontSize = settings.fontSize + 'px';
      saveSettings(settings);
    });

    // Theme toggle (cycles: light -> dark -> sepia)
    const themes = ['light', 'dark', 'sepia'];
    let themeIndex = themes.indexOf(settings.theme || 'light');
    if (themeIndex === -1) themeIndex = 0;

    overlay.querySelector('#rm-theme-toggle').addEventListener('click', () => {
      themeIndex = (themeIndex + 1) % themes.length;
      settings.theme = themes[themeIndex];
      overlay.className = `rm-theme-${settings.theme}`;
      saveSettings(settings);
    });
  }

  function saveSettings(settings) {
    chrome.runtime.sendMessage({ type: 'update-settings', settings });
  }

  // --- Open / Close Reader ---

  async function openReader() {
    if (readerActive) return;

    // Get settings
    let settings;
    try {
      const response = await chrome.runtime.sendMessage({ type: 'get-settings' });
      settings = response.settings;
    } catch {
      settings = {
        fontFamily: 'serif',
        fontSize: 18,
        lineHeight: 1.6,
        maxWidth: 700,
        theme: 'light'
      };
    }

    // Check premium for non-light themes and non-serif fonts
    let isPaid = false;
    try {
      const payResponse = await chrome.runtime.sendMessage({ type: 'get-payment-status' });
      isPaid = payResponse.paid;
    } catch { /* default to free */ }

    if (!isPaid) {
      // Force free defaults
      settings.theme = 'light';
      settings.fontFamily = 'serif';
    }

    const article = extractArticle();

    originalScrollPos = window.scrollY;
    overlayEl = createReaderOverlay(article, settings);
    document.body.appendChild(overlayEl);
    document.body.style.overflow = 'hidden';

    // Premium gate on controls if not paid
    if (!isPaid) {
      const fontBtn = overlayEl.querySelector('#rm-font-toggle');
      const themeBtn = overlayEl.querySelector('#rm-theme-toggle');

      fontBtn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        showPremiumToast();
      }, true);

      themeBtn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        showPremiumToast();
      }, true);

      fontBtn.classList.add('rm-locked');
      themeBtn.classList.add('rm-locked');
    }

    setupReaderControls(overlayEl, settings);
    readerActive = true;

    // Track stats
    chrome.runtime.sendMessage({ type: 'increment-stats' });
  }

  function showPremiumToast() {
    let toast = document.querySelector('#rm-premium-toast');
    if (toast) toast.remove();

    toast = document.createElement('div');
    toast.id = 'rm-premium-toast';
    toast.textContent = 'Upgrade to PRO for custom themes and fonts';
    toast.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);background:#4f46e5;color:#fff;padding:10px 20px;border-radius:8px;font-size:14px;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.2);animation:rm-toast-in 0.3s ease;';
    document.body.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 2500);
  }

  function closeReader() {
    if (!readerActive || !overlayEl) return;

    if (overlayEl._escHandler) {
      document.removeEventListener('keydown', overlayEl._escHandler);
    }

    overlayEl.remove();
    overlayEl = null;
    document.body.style.overflow = '';
    window.scrollTo(0, originalScrollPos);
    readerActive = false;
  }

  // --- Message Listener ---

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'toggle-reader') {
      if (readerActive) {
        closeReader();
      } else {
        openReader();
      }
      sendResponse({ active: !readerActive });
      return;
    }

    if (message.type === 'activate-reader') {
      if (!readerActive) {
        openReader();
      }
      sendResponse({ active: true });
      return;
    }

    if (message.type === 'deactivate-reader') {
      if (readerActive) {
        closeReader();
      }
      sendResponse({ active: false });
      return;
    }

    if (message.type === 'update-reader-settings') {
      if (readerActive && overlayEl) {
        const s = message.settings;
        const articleEl = overlayEl.querySelector('#rm-article');
        if (articleEl) {
          if (s.fontFamily) articleEl.style.fontFamily = getFontStack(s.fontFamily);
          if (s.fontSize) articleEl.style.fontSize = s.fontSize + 'px';
          if (s.lineHeight) articleEl.style.lineHeight = s.lineHeight;
          if (s.maxWidth) articleEl.style.maxWidth = s.maxWidth + 'px';
        }
        if (s.theme) {
          overlayEl.className = `rm-theme-${s.theme}`;
        }
      }
      sendResponse({ success: true });
      return;
    }

    if (message.type === 'get-reader-status') {
      sendResponse({ active: readerActive });
      return;
    }
  });
})();
