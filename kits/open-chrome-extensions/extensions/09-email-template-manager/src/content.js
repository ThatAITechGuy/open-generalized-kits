// Email Template Manager — Content Script
// Detects email compose areas on Gmail, Outlook, and Yahoo Mail.
// Inserts template text and provides a floating template picker button.

(() => {
  'use strict';

  // =========================================================================
  // Constants
  // =========================================================================

  const COMPOSE_SELECTORS = [
    // Gmail
    'div[aria-label="Message Body"][role="textbox"]',
    'div.Am.Al.editable',
    'div[g_editable="true"]',
    // Outlook
    'div[aria-label="Message body"][role="textbox"]',
    'div[role="textbox"][contenteditable="true"]',
    // Yahoo
    'div[data-test-id="compose-editor-container"] div[contenteditable="true"]',
    // Generic contenteditable fallback
    'div[contenteditable="true"][role="textbox"]'
  ];

  const FLOAT_BTN_ID = 'etm-float-btn';
  const PICKER_ID = 'etm-template-picker';
  const TOAST_ID = 'etm-toast';

  let currentComposeArea = null;
  let floatBtn = null;
  let picker = null;
  let repositionRAF = null;

  // =========================================================================
  // Compose Area Detection
  // =========================================================================

  /**
   * Find the first visible compose area on the page.
   */
  function findComposeArea() {
    for (const selector of COMPOSE_SELECTORS) {
      const el = document.querySelector(selector);
      if (el && isVisible(el)) return el;
    }
    // Fallback: check activeElement
    const active = document.activeElement;
    if (active && (active.isContentEditable || active.tagName === 'TEXTAREA')) {
      return active;
    }
    return null;
  }

  /**
   * Find ALL visible compose areas (for the MutationObserver to track).
   */
  function findAllComposeAreas() {
    const results = [];
    for (const selector of COMPOSE_SELECTORS) {
      const els = document.querySelectorAll(selector);
      els.forEach(el => {
        if (isVisible(el) && !results.includes(el)) results.push(el);
      });
    }
    return results;
  }

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  // =========================================================================
  // Text Insertion
  // =========================================================================

  function insertText(text) {
    let target = findComposeArea();

    if (!target) {
      // Last resort: try the active element
      const active = document.activeElement;
      if (active && (active.isContentEditable || active.tagName === 'TEXTAREA')) {
        target = active;
      }
    }

    if (!target) return false;

    if (target.isContentEditable) {
      // Convert newlines to <br> for contenteditable divs
      const html = escapeHtml(text).replace(/\n/g, '<br>');
      target.focus();
      // Use insertHTML command for better undo support
      document.execCommand('insertHTML', false, html);
    } else if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
      const start = target.selectionStart;
      const end = target.selectionEnd;
      target.focus();
      target.value = target.value.slice(0, start) + text + target.value.slice(end);
      target.selectionStart = target.selectionEnd = start + text.length;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }

    return true;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // =========================================================================
  // Message Listener (from background / popup)
  // =========================================================================

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'insert-text') {
      const success = insertText(message.text);
      if (success) {
        showToast('Template inserted');
      } else {
        showToast('No compose area found');
      }
      sendResponse({ success });
      return;
    }

    // The popup sends "insert-template" with { body }
    if (message.type === 'insert-template') {
      const success = insertText(message.body);
      if (success) {
        showToast('Template inserted');
      } else {
        showToast('No compose area found');
      }
      sendResponse({ success });
      return;
    }
  });

  // =========================================================================
  // Floating Button
  // =========================================================================

  function createFloatButton() {
    if (document.getElementById(FLOAT_BTN_ID)) return;

    floatBtn = document.createElement('div');
    floatBtn.id = FLOAT_BTN_ID;
    floatBtn.title = 'Insert email template';
    floatBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
        <polyline points="10 9 9 9 8 9"/>
      </svg>
    `;

    floatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePicker();
    });

    document.body.appendChild(floatBtn);
  }

  function removeFloatButton() {
    const btn = document.getElementById(FLOAT_BTN_ID);
    if (btn) btn.remove();
    floatBtn = null;
    removePicker();
  }

  function positionFloatButton(composeEl) {
    if (!floatBtn || !composeEl) return;

    const rect = composeEl.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

    // Position at the top-right corner of the compose area
    const top = rect.top + scrollTop - 4;
    const left = rect.right + scrollLeft - 40;

    floatBtn.style.top = Math.max(8, top) + 'px';
    floatBtn.style.left = Math.min(left, window.innerWidth - 48) + 'px';
  }

  // =========================================================================
  // Template Picker (Mini Popup)
  // =========================================================================

  function togglePicker() {
    if (picker && picker.classList.contains('etm-picker-visible')) {
      removePicker();
    } else {
      showPicker();
    }
  }

  async function showPicker() {
    removePicker();

    picker = document.createElement('div');
    picker.id = PICKER_ID;

    // Header
    const header = document.createElement('div');
    header.className = 'etm-picker-header';

    const title = document.createElement('span');
    title.className = 'etm-picker-title';
    title.textContent = 'Templates';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'etm-picker-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removePicker();
    });

    header.appendChild(title);
    header.appendChild(closeBtn);
    picker.appendChild(header);

    // Search
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'etm-picker-search';
    searchInput.placeholder = 'Search templates...';
    searchInput.addEventListener('input', () => {
      renderPickerList(searchInput.value.trim().toLowerCase());
    });
    picker.appendChild(searchInput);

    // Template list container
    const listContainer = document.createElement('div');
    listContainer.className = 'etm-picker-list';
    listContainer.id = 'etm-picker-list';
    picker.appendChild(listContainer);

    document.body.appendChild(picker);

    // Position the picker near the float button
    positionPicker();

    // Slight delay for CSS transition
    requestAnimationFrame(() => {
      picker.classList.add('etm-picker-visible');
      searchInput.focus();
    });

    // Load and render templates
    await renderPickerList('');
  }

  function positionPicker() {
    if (!picker || !floatBtn) return;

    const btnRect = floatBtn.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

    let top = btnRect.bottom + scrollTop + 6;
    let left = btnRect.right + scrollLeft - 280;

    // Keep within viewport
    if (left < 8) left = 8;
    if (left + 280 > window.innerWidth) left = window.innerWidth - 288;
    if (top + 340 > window.innerHeight + window.scrollY) {
      top = btnRect.top + scrollTop - 346;
    }

    picker.style.top = top + 'px';
    picker.style.left = left + 'px';
  }

  function removePicker() {
    const existing = document.getElementById(PICKER_ID);
    if (existing) existing.remove();
    picker = null;
  }

  async function renderPickerList(query) {
    const listContainer = document.getElementById('etm-picker-list');
    if (!listContainer) return;

    let templates = [];
    let variables = [];

    try {
      const tplResponse = await chrome.storage.local.get(['templates', 'variables']);
      templates = tplResponse.templates || [];
      variables = tplResponse.variables || [];
    } catch {
      listContainer.innerHTML = '<div class="etm-picker-empty">Could not load templates</div>';
      return;
    }

    // Filter by search query
    if (query) {
      templates = templates.filter(t =>
        (t.name || '').toLowerCase().includes(query) ||
        (t.body || '').toLowerCase().includes(query) ||
        (t.category || '').toLowerCase().includes(query)
      );
    }

    // Sort by most recently updated
    templates.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    if (templates.length === 0) {
      listContainer.innerHTML = query
        ? '<div class="etm-picker-empty">No matching templates</div>'
        : '<div class="etm-picker-empty">No templates yet. Open the extension popup to create one.</div>';
      return;
    }

    listContainer.innerHTML = '';

    templates.forEach(t => {
      const item = document.createElement('div');
      item.className = 'etm-picker-item';

      const nameRow = document.createElement('div');
      nameRow.className = 'etm-picker-item-name';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = t.name || 'Untitled';
      nameRow.appendChild(nameSpan);

      if (t.category) {
        const cat = document.createElement('span');
        cat.className = 'etm-picker-item-cat';
        cat.textContent = t.category;
        nameRow.appendChild(cat);
      }

      const preview = document.createElement('div');
      preview.className = 'etm-picker-item-preview';
      preview.textContent = truncate(t.body || '', 80);

      item.appendChild(nameRow);
      item.appendChild(preview);

      item.addEventListener('click', (e) => {
        e.stopPropagation();
        insertFromPicker(t, variables);
      });

      listContainer.appendChild(item);
    });
  }

  async function insertFromPicker(template, variables) {
    // Substitute variables
    let body = template.body || '';
    if (variables && variables.length > 0) {
      for (const v of variables) {
        const pattern = new RegExp(`\\{\\{\\s*${escapeRegex(v.key)}\\s*\\}\\}`, 'gi');
        body = body.replace(pattern, v.value);
      }
    }

    const success = insertText(body);

    if (success) {
      // Track usage via background
      try {
        await chrome.runtime.sendMessage({ type: 'track-usage', id: template.id });
      } catch {
        // Background unavailable — non-critical
      }
      showToast('Template inserted');
    } else {
      showToast('No compose area found');
    }

    removePicker();
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function truncate(text, maxLen) {
    if (text.length <= maxLen) return text;
    return text.substring(0, maxLen) + '...';
  }

  // =========================================================================
  // Toast
  // =========================================================================

  function showToast(message) {
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = TOAST_ID;
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('etm-toast-show');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
      toast.classList.remove('etm-toast-show');
    }, 2500);
  }

  // =========================================================================
  // MutationObserver — Watch for Compose Areas
  // =========================================================================

  function checkComposeAreas() {
    const areas = findAllComposeAreas();

    if (areas.length > 0) {
      const target = areas[0];

      if (target !== currentComposeArea) {
        currentComposeArea = target;
        createFloatButton();
        positionFloatButton(currentComposeArea);
      }
    } else {
      if (currentComposeArea) {
        currentComposeArea = null;
        removeFloatButton();
      }
    }
  }

  // Reposition the button on scroll / resize
  function scheduleReposition() {
    if (repositionRAF) cancelAnimationFrame(repositionRAF);
    repositionRAF = requestAnimationFrame(() => {
      if (currentComposeArea && floatBtn) {
        if (!isVisible(currentComposeArea)) {
          currentComposeArea = null;
          removeFloatButton();
        } else {
          positionFloatButton(currentComposeArea);
          if (picker) positionPicker();
        }
      }
    });
  }

  // MutationObserver to detect DOM changes (compose open/close)
  const observer = new MutationObserver(() => {
    checkComposeAreas();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: false,
    characterData: false
  });

  // Also listen for focus events — helps detect compose areas that get focused
  document.addEventListener('focusin', () => {
    // Small delay to let the DOM settle after focus
    setTimeout(checkComposeAreas, 100);
  }, true);

  // Reposition on scroll and resize
  window.addEventListener('scroll', scheduleReposition, { passive: true });
  window.addEventListener('resize', scheduleReposition, { passive: true });

  // Dismiss picker when clicking outside
  document.addEventListener('click', (e) => {
    if (!picker) return;
    if (picker.contains(e.target)) return;
    if (floatBtn && floatBtn.contains(e.target)) return;
    removePicker();
  }, true);

  // Dismiss picker on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && picker) {
      removePicker();
    }
  }, true);

  // Initial check
  setTimeout(checkComposeAreas, 1000);

  // Periodic fallback check (some SPAs don't trigger mutation observers well)
  setInterval(checkComposeAreas, 3000);
})();
