// JSON Viewer & Formatter — Content Script
// Detects raw JSON in browser tabs and renders an interactive tree view.

(function () {
  'use strict';

  // Guard: only run once
  if (window.__jsonViewerActive) return;

  // --- Detect JSON ---

  let rawJSON = '';
  let parsedJSON = null;
  let parseTime = 0;

  function detectJSON() {
    // Check if the page is raw JSON by examining the body content
    const body = document.body;
    if (!body) return false;

    // If the page has complex structure, it's not raw JSON
    const children = body.children;
    if (children.length > 1) return false;

    // Typically raw JSON is served in a <pre> tag or directly as text
    let text = '';
    if (children.length === 1 && children[0].tagName === 'PRE') {
      text = children[0].textContent;
    } else if (children.length === 0 || (children.length === 1 && children[0].tagName === 'PRE')) {
      text = body.textContent;
    } else {
      return false;
    }

    text = text.trim();
    if (!text) return false;

    // Quick check: must start with { or [ for JSON
    const firstChar = text[0];
    if (firstChar !== '{' && firstChar !== '[') return false;

    try {
      const t0 = performance.now();
      parsedJSON = JSON.parse(text);
      parseTime = (performance.now() - t0).toFixed(1);
      rawJSON = text;
      return true;
    } catch {
      return false;
    }
  }

  // --- Settings ---

  let settings = {
    theme: 'light',
    expandDepth: 2,
    fontSize: 13,
    autoDetect: true
  };

  let isPaid = false;

  async function loadSettings() {
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'get-settings' });
      if (resp && resp.settings) settings = resp.settings;
    } catch { /* use defaults */ }
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'get-payment-status' });
      if (resp) isPaid = resp.paid;
    } catch { /* default false */ }
  }

  // --- Initialize ---

  async function init() {
    await loadSettings();

    if (!settings.autoDetect) return;
    if (!detectJSON()) return;

    window.__jsonViewerActive = true;
    renderViewer();
  }

  // --- Render Main Viewer ---

  let currentView = 'formatted'; // 'formatted' | 'raw'
  let searchTerm = '';
  let searchMatches = 0;

  function renderViewer() {
    // Clear the page
    document.documentElement.className = '';
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.title = 'JSON Viewer - ' + document.title;

    // Apply theme class
    document.documentElement.setAttribute('data-jv-theme', settings.theme);

    // Build the UI
    const container = document.createElement('div');
    container.id = 'jv-container';

    // --- Toolbar ---
    const toolbar = document.createElement('div');
    toolbar.id = 'jv-toolbar';
    toolbar.innerHTML = `
      <div class="jv-toolbar-left">
        <span class="jv-logo">{ } JSON Viewer</span>
        <div class="jv-search-wrap${isPaid ? '' : ' jv-locked'}">
          <input type="text" id="jv-search" placeholder="Search keys or values..." autocomplete="off" ${isPaid ? '' : 'disabled'} />
          <span id="jv-search-count" class="jv-search-count"></span>
          ${isPaid ? '' : '<span class="jv-lock-badge" title="PRO feature">PRO</span>'}
        </div>
      </div>
      <div class="jv-toolbar-right">
        <button id="jv-btn-expand-all" class="jv-btn" title="Expand all">Expand All</button>
        <button id="jv-btn-collapse-all" class="jv-btn" title="Collapse all">Collapse All</button>
        <button id="jv-btn-toggle-view" class="jv-btn" title="Toggle raw/formatted">Raw</button>
        <button id="jv-btn-copy" class="jv-btn jv-btn-primary" title="Copy JSON">Copy</button>
        <button id="jv-btn-theme" class="jv-btn" title="Toggle theme">${settings.theme === 'dark' ? 'Light' : 'Dark'}</button>
      </div>
    `;

    // --- Content Area ---
    const content = document.createElement('div');
    content.id = 'jv-content';

    // Formatted view
    const formatted = document.createElement('div');
    formatted.id = 'jv-formatted';
    formatted.className = 'jv-view active';

    const treeWrap = document.createElement('div');
    treeWrap.id = 'jv-tree-wrap';
    treeWrap.style.fontSize = settings.fontSize + 'px';

    const lineNumbers = document.createElement('div');
    lineNumbers.id = 'jv-line-numbers';

    const tree = document.createElement('div');
    tree.id = 'jv-tree';

    treeWrap.appendChild(lineNumbers);
    treeWrap.appendChild(tree);
    formatted.appendChild(treeWrap);

    // Raw view
    const rawView = document.createElement('div');
    rawView.id = 'jv-raw';
    rawView.className = 'jv-view';
    const rawPre = document.createElement('pre');
    rawPre.id = 'jv-raw-pre';
    rawPre.style.fontSize = settings.fontSize + 'px';
    rawPre.textContent = JSON.stringify(parsedJSON, null, 2);
    rawView.appendChild(rawPre);

    content.appendChild(formatted);
    content.appendChild(rawView);

    // --- Footer ---
    const footer = document.createElement('div');
    footer.id = 'jv-footer';
    const jsonSize = new Blob([rawJSON]).size;
    const sizeStr = jsonSize > 1024 * 1024
      ? (jsonSize / (1024 * 1024)).toFixed(2) + ' MB'
      : jsonSize > 1024
        ? (jsonSize / 1024).toFixed(1) + ' KB'
        : jsonSize + ' B';
    const itemCount = Array.isArray(parsedJSON)
      ? parsedJSON.length + ' items'
      : typeof parsedJSON === 'object' && parsedJSON !== null
        ? Object.keys(parsedJSON).length + ' keys'
        : '';
    footer.innerHTML = `
      <span>Size: <strong>${sizeStr}</strong></span>
      <span>Root: <strong>${Array.isArray(parsedJSON) ? 'Array' : typeof parsedJSON === 'object' ? 'Object' : typeof parsedJSON}</strong> (${itemCount})</span>
      <span>Parsed in <strong>${parseTime}ms</strong></span>
    `;

    // --- Toast ---
    const toast = document.createElement('div');
    toast.id = 'jv-toast';
    toast.className = 'jv-toast';

    container.appendChild(toolbar);
    container.appendChild(content);
    container.appendChild(footer);
    container.appendChild(toast);
    document.body.appendChild(container);

    // Build tree
    buildTree(tree, lineNumbers);

    // Bind events
    bindEvents();
  }

  // --- Tree Builder ---

  let lineCounter = 0;
  let lineNumbersEl = null;

  function buildTree(treeEl, lineNumsEl) {
    lineCounter = 0;
    lineNumbersEl = lineNumsEl;
    treeEl.innerHTML = '';
    lineNumsEl.innerHTML = '';

    const rootNode = createNode('', parsedJSON, 0, '$');
    treeEl.appendChild(rootNode);

    updateLineNumbers();
  }

  function createNode(key, value, depth, path) {
    const type = getType(value);
    const isExpandable = type === 'object' || type === 'array';

    const row = document.createElement('div');
    row.className = 'jv-row';
    row.dataset.path = path;
    row.dataset.depth = depth;
    row.style.paddingLeft = (depth * 20 + 8) + 'px';

    lineCounter++;
    const lineNum = lineCounter;
    row.dataset.line = lineNum;

    if (isExpandable) {
      const shouldExpand = depth < settings.expandDepth;

      // Toggle arrow
      const toggle = document.createElement('span');
      toggle.className = 'jv-toggle' + (shouldExpand ? ' jv-open' : '');
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleNode(row);
      });
      row.appendChild(toggle);

      // Key
      if (key !== '') {
        const keyEl = document.createElement('span');
        keyEl.className = 'jv-key';
        keyEl.textContent = key;
        keyEl.title = 'Click to copy path: ' + path;
        keyEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!isPaid) { showToast('Copy paths is a PRO feature'); return; }
          copyToClipboard(path);
          showToast('Path copied: ' + path);
        });
        row.appendChild(keyEl);

        const colon = document.createElement('span');
        colon.className = 'jv-colon';
        colon.textContent = ': ';
        row.appendChild(colon);
      }

      // Bracket open
      const bracketOpen = document.createElement('span');
      bracketOpen.className = 'jv-bracket';
      bracketOpen.textContent = type === 'array' ? '[' : '{';
      row.appendChild(bracketOpen);

      // Item count (shown when collapsed)
      const count = type === 'array' ? value.length : Object.keys(value).length;
      const countLabel = type === 'array'
        ? count + (count === 1 ? ' item' : ' items')
        : count + (count === 1 ? ' key' : ' keys');
      const countEl = document.createElement('span');
      countEl.className = 'jv-count';
      countEl.textContent = countLabel;
      if (shouldExpand) countEl.style.display = 'none';
      row.appendChild(countEl);

      // Ellipsis (shown when collapsed)
      const ellipsis = document.createElement('span');
      ellipsis.className = 'jv-ellipsis';
      ellipsis.textContent = '...';
      if (shouldExpand) ellipsis.style.display = 'none';
      row.appendChild(ellipsis);

      // Closing bracket inline (shown when collapsed)
      const bracketCloseInline = document.createElement('span');
      bracketCloseInline.className = 'jv-bracket jv-bracket-close-inline';
      bracketCloseInline.textContent = type === 'array' ? ']' : '}';
      if (shouldExpand) bracketCloseInline.style.display = 'none';
      row.appendChild(bracketCloseInline);

      // Children container
      const children = document.createElement('div');
      children.className = 'jv-children' + (shouldExpand ? '' : ' jv-collapsed');

      if (type === 'array') {
        value.forEach((item, i) => {
          const childPath = path + '[' + i + ']';
          const childNode = createNode(String(i), item, depth + 1, childPath);
          children.appendChild(childNode);
        });
      } else {
        const keys = Object.keys(value);
        keys.forEach((k) => {
          const childPath = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)
            ? path + '.' + k
            : path + '["' + k.replace(/"/g, '\\"') + '"]';
          const childNode = createNode(k, value[k], depth + 1, childPath);
          children.appendChild(childNode);
        });
      }

      // Closing bracket row
      const closingRow = document.createElement('div');
      closingRow.className = 'jv-row jv-closing-row';
      closingRow.style.paddingLeft = (depth * 20 + 8) + 'px';
      lineCounter++;
      closingRow.dataset.line = lineCounter;

      const bracketClose = document.createElement('span');
      bracketClose.className = 'jv-bracket';
      bracketClose.textContent = type === 'array' ? ']' : '}';
      closingRow.appendChild(bracketClose);

      if (!shouldExpand) {
        closingRow.style.display = 'none';
      }

      const wrapper = document.createElement('div');
      wrapper.className = 'jv-node';
      wrapper.appendChild(row);
      wrapper.appendChild(children);
      wrapper.appendChild(closingRow);

      return wrapper;

    } else {
      // Leaf node

      // Key
      if (key !== '') {
        const keyEl = document.createElement('span');
        keyEl.className = 'jv-key';
        keyEl.textContent = key;
        keyEl.title = 'Click to copy path: ' + path;
        keyEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!isPaid) { showToast('Copy paths is a PRO feature'); return; }
          copyToClipboard(path);
          showToast('Path copied: ' + path);
        });
        row.appendChild(keyEl);

        const colon = document.createElement('span');
        colon.className = 'jv-colon';
        colon.textContent = ': ';
        row.appendChild(colon);
      }

      // Value
      const valEl = document.createElement('span');
      valEl.className = 'jv-value jv-type-' + type;

      if (type === 'string') {
        valEl.textContent = '"' + value + '"';
      } else if (type === 'null') {
        valEl.textContent = 'null';
      } else {
        valEl.textContent = String(value);
      }

      valEl.title = 'Click to copy value';
      valEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const copyVal = type === 'string' ? value : JSON.stringify(value);
        copyToClipboard(copyVal);
        showToast('Value copied');
      });

      row.appendChild(valEl);
      return row;
    }
  }

  // --- Toggle Node ---

  function toggleNode(row) {
    const node = row.closest('.jv-node');
    if (!node) return;

    const children = node.querySelector(':scope > .jv-children');
    const closingRow = node.querySelector(':scope > .jv-closing-row');
    const toggle = row.querySelector('.jv-toggle');
    const countEl = row.querySelector('.jv-count');
    const ellipsis = row.querySelector('.jv-ellipsis');
    const bracketCloseInline = row.querySelector('.jv-bracket-close-inline');

    if (!children) return;

    const isCollapsed = children.classList.contains('jv-collapsed');

    if (isCollapsed) {
      // Expand
      children.classList.remove('jv-collapsed');
      if (toggle) toggle.classList.add('jv-open');
      if (countEl) countEl.style.display = 'none';
      if (ellipsis) ellipsis.style.display = 'none';
      if (bracketCloseInline) bracketCloseInline.style.display = 'none';
      if (closingRow) closingRow.style.display = '';
    } else {
      // Collapse
      children.classList.add('jv-collapsed');
      if (toggle) toggle.classList.remove('jv-open');
      if (countEl) countEl.style.display = '';
      if (ellipsis) ellipsis.style.display = '';
      if (bracketCloseInline) bracketCloseInline.style.display = '';
      if (closingRow) closingRow.style.display = 'none';
    }

    updateLineNumbers();
  }

  function expandAll() {
    const nodes = document.querySelectorAll('#jv-tree .jv-children.jv-collapsed');
    nodes.forEach(children => {
      children.classList.remove('jv-collapsed');
      const node = children.closest('.jv-node');
      if (!node) return;
      const row = node.querySelector(':scope > .jv-row');
      const toggle = row ? row.querySelector('.jv-toggle') : null;
      const countEl = row ? row.querySelector('.jv-count') : null;
      const ellipsis = row ? row.querySelector('.jv-ellipsis') : null;
      const bracketCloseInline = row ? row.querySelector('.jv-bracket-close-inline') : null;
      const closingRow = node.querySelector(':scope > .jv-closing-row');
      if (toggle) toggle.classList.add('jv-open');
      if (countEl) countEl.style.display = 'none';
      if (ellipsis) ellipsis.style.display = 'none';
      if (bracketCloseInline) bracketCloseInline.style.display = 'none';
      if (closingRow) closingRow.style.display = '';
    });
    updateLineNumbers();
  }

  function collapseAll() {
    const nodes = document.querySelectorAll('#jv-tree .jv-children:not(.jv-collapsed)');
    nodes.forEach(children => {
      children.classList.add('jv-collapsed');
      const node = children.closest('.jv-node');
      if (!node) return;
      const row = node.querySelector(':scope > .jv-row');
      const toggle = row ? row.querySelector('.jv-toggle') : null;
      const countEl = row ? row.querySelector('.jv-count') : null;
      const ellipsis = row ? row.querySelector('.jv-ellipsis') : null;
      const bracketCloseInline = row ? row.querySelector('.jv-bracket-close-inline') : null;
      const closingRow = node.querySelector(':scope > .jv-closing-row');
      if (toggle) toggle.classList.remove('jv-open');
      if (countEl) countEl.style.display = '';
      if (ellipsis) ellipsis.style.display = '';
      if (bracketCloseInline) bracketCloseInline.style.display = '';
      if (closingRow) closingRow.style.display = 'none';
    });
    updateLineNumbers();
  }

  // --- Line Numbers ---

  function updateLineNumbers() {
    if (!lineNumbersEl) return;

    // Count visible rows
    const rows = document.querySelectorAll('#jv-tree .jv-row');
    let visibleCount = 0;
    rows.forEach(row => {
      // Check if the row is visible (not inside a collapsed parent)
      if (isRowVisible(row)) {
        visibleCount++;
      }
    });

    let html = '';
    for (let i = 1; i <= visibleCount; i++) {
      html += '<div class="jv-ln">' + i + '</div>';
    }
    lineNumbersEl.innerHTML = html;
  }

  function isRowVisible(el) {
    let parent = el.parentElement;
    while (parent && parent.id !== 'jv-tree') {
      if (parent.classList.contains('jv-collapsed')) return false;
      if (parent.classList.contains('jv-closing-row') && parent.style.display === 'none') return false;
      parent = parent.parentElement;
    }
    // Also check the row's own display
    if (el.style.display === 'none') return false;
    return true;
  }

  // --- Search ---

  function performSearch(term) {
    // Clear previous highlights
    document.querySelectorAll('#jv-tree .jv-highlight').forEach(el => {
      const text = el.textContent;
      el.replaceWith(document.createTextNode(text));
    });

    searchMatches = 0;
    const countEl = document.getElementById('jv-search-count');

    if (!term || term.length === 0) {
      if (countEl) countEl.textContent = '';
      return;
    }

    const termLower = term.toLowerCase();

    // Search through all key and value elements
    const elements = document.querySelectorAll('#jv-tree .jv-key, #jv-tree .jv-value');
    elements.forEach(el => {
      const text = el.textContent;
      const textLower = text.toLowerCase();
      const idx = textLower.indexOf(termLower);

      if (idx !== -1) {
        searchMatches++;

        // Expand parents to make match visible
        expandParents(el);

        // Highlight the match
        highlightText(el, term);
      }
    });

    if (countEl) {
      countEl.textContent = searchMatches + (searchMatches === 1 ? ' match' : ' matches');
    }

    updateLineNumbers();
  }

  function highlightText(el, term) {
    const text = el.textContent;
    const lowerText = text.toLowerCase();
    const lowerTerm = term.toLowerCase();
    const idx = lowerText.indexOf(lowerTerm);
    if (idx === -1) return;

    const frag = document.createDocumentFragment();

    let lastIdx = 0;
    let pos = idx;
    const tempLower = lowerText;

    while (pos !== -1) {
      // Text before match
      if (pos > lastIdx) {
        frag.appendChild(document.createTextNode(text.substring(lastIdx, pos)));
      }

      // Highlighted match
      const highlight = document.createElement('span');
      highlight.className = 'jv-highlight';
      highlight.textContent = text.substring(pos, pos + term.length);
      frag.appendChild(highlight);

      lastIdx = pos + term.length;
      pos = tempLower.indexOf(lowerTerm, lastIdx);
    }

    // Remaining text
    if (lastIdx < text.length) {
      frag.appendChild(document.createTextNode(text.substring(lastIdx)));
    }

    el.textContent = '';
    el.appendChild(frag);
  }

  function expandParents(el) {
    let parent = el.parentElement;
    while (parent && parent.id !== 'jv-tree') {
      if (parent.classList.contains('jv-children') && parent.classList.contains('jv-collapsed')) {
        parent.classList.remove('jv-collapsed');
        const node = parent.closest('.jv-node');
        if (node) {
          const row = node.querySelector(':scope > .jv-row');
          const toggle = row ? row.querySelector('.jv-toggle') : null;
          const countEl = row ? row.querySelector('.jv-count') : null;
          const ellipsis = row ? row.querySelector('.jv-ellipsis') : null;
          const bracketCloseInline = row ? row.querySelector('.jv-bracket-close-inline') : null;
          const closingRow = node.querySelector(':scope > .jv-closing-row');
          if (toggle) toggle.classList.add('jv-open');
          if (countEl) countEl.style.display = 'none';
          if (ellipsis) ellipsis.style.display = 'none';
          if (bracketCloseInline) bracketCloseInline.style.display = 'none';
          if (closingRow) closingRow.style.display = '';
        }
      }
      parent = parent.parentElement;
    }
  }

  // --- Events ---

  function bindEvents() {
    // Search
    const searchInput = document.getElementById('jv-search');
    if (searchInput) {
      let debounce;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          if (!isPaid) return;
          searchTerm = searchInput.value.trim();
          performSearch(searchTerm);
        }, 200);
      });
    }

    // Expand All
    const expandAllBtn = document.getElementById('jv-btn-expand-all');
    if (expandAllBtn) {
      expandAllBtn.addEventListener('click', expandAll);
    }

    // Collapse All
    const collapseAllBtn = document.getElementById('jv-btn-collapse-all');
    if (collapseAllBtn) {
      collapseAllBtn.addEventListener('click', collapseAll);
    }

    // Toggle Raw/Formatted
    const toggleViewBtn = document.getElementById('jv-btn-toggle-view');
    if (toggleViewBtn) {
      toggleViewBtn.addEventListener('click', () => {
        const formattedView = document.getElementById('jv-formatted');
        const rawView = document.getElementById('jv-raw');

        if (currentView === 'formatted') {
          currentView = 'raw';
          formattedView.classList.remove('active');
          rawView.classList.add('active');
          toggleViewBtn.textContent = 'Tree';
        } else {
          currentView = 'formatted';
          rawView.classList.remove('active');
          formattedView.classList.add('active');
          toggleViewBtn.textContent = 'Raw';
        }
      });
    }

    // Copy
    const copyBtn = document.getElementById('jv-btn-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const formatted = JSON.stringify(parsedJSON, null, 2);
        copyToClipboard(formatted);
        showToast('JSON copied to clipboard');
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
      });
    }

    // Theme toggle
    const themeBtn = document.getElementById('jv-btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        if (!isPaid) {
          showToast('Dark theme is a PRO feature');
          return;
        }
        const current = document.documentElement.getAttribute('data-jv-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-jv-theme', next);
        themeBtn.textContent = next === 'dark' ? 'Light' : 'Dark';
        settings.theme = next;
        chrome.runtime.sendMessage({ type: 'update-settings', settings: { theme: next } });
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl+F or Cmd+F => focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (searchInput && isPaid) {
          e.preventDefault();
          searchInput.focus();
        }
      }
    });
  }

  // --- Helpers ---

  function getType(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  }

  function copyToClipboard(text) {
    try {
      navigator.clipboard.writeText(text);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  }

  function showToast(message) {
    const toast = document.getElementById('jv-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('jv-toast-show');
    setTimeout(() => {
      toast.classList.remove('jv-toast-show');
    }, 2000);
  }

  // --- Run ---
  init();
})();