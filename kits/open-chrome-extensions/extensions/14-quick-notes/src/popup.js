// Quick Notes — Popup Logic
// Tabs, note CRUD, site notes, markdown, settings.

const extpay = ExtPay('quick-notes-pro');

// --- State ---
let isPaid = false;
let currentHostname = '';
let allNotes = [];
let settings = { defaultColor: 'yellow', autoSaveInterval: 2000 };
let autoSaveTimer = null;
let editingNoteId = null;

// --- Constants ---
const FREE_NOTE_LIMIT = 5;
const NOTE_COLORS = {
  yellow: '#fef3c7',
  blue: '#dbeafe',
  green: '#d1fae5',
  pink: '#fce7f3',
  purple: '#ede9fe'
};
const NOTE_BORDER_COLORS = {
  yellow: '#f59e0b',
  blue: '#3b82f6',
  green: '#10b981',
  pink: '#ec4899',
  purple: '#8b5cf6'
};

// --- DOM Refs ---
const globalNotepad = document.getElementById('global-notepad');
const notepadStatus = document.getElementById('notepad-status');
const previewToggle = document.getElementById('preview-toggle');
const markdownPreview = document.getElementById('markdown-preview');
const notesList = document.getElementById('notes-list');
const addNoteBtn = document.getElementById('add-note-btn');
const notesLimit = document.getElementById('notes-limit');
const siteHostname = document.getElementById('site-hostname');
const siteNotesList = document.getElementById('site-notes-list');
const addSiteNoteBtn = document.getElementById('add-site-note-btn');
const siteLocked = document.getElementById('site-locked');
const defaultColorSelect = document.getElementById('default-color');
const autoSaveIntervalSelect = document.getElementById('auto-save-interval');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');
const deleteAllBtn = document.getElementById('delete-all-btn');
const upgradeBanner = document.getElementById('upgrade-banner');
const upgradeBtn = document.getElementById('upgrade-btn');

// --- Init ---

async function init() {
  await checkPaymentStatus();
  await loadSettings();
  await getCurrentHostname();
  await loadAllNotes();
  setupTabs();
  setupNotepad();
  setupEventListeners();
  renderGlobalNotes();
  renderSiteNotes();
}

async function checkPaymentStatus() {
  try {
    const user = await extpay.getUser();
    isPaid = user.paid;
  } catch {
    isPaid = false;
  }
  if (!isPaid) {
    upgradeBanner.classList.remove('hidden');
  } else {
    upgradeBanner.classList.add('hidden');
  }
}

async function loadSettings() {
  const response = await chrome.runtime.sendMessage({ type: 'get-settings' });
  if (response && response.settings) {
    settings = response.settings;
    defaultColorSelect.value = settings.defaultColor;
    autoSaveIntervalSelect.value = settings.autoSaveInterval;
  }
}

async function getCurrentHostname() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
      const url = new URL(tab.url);
      currentHostname = url.hostname;
      siteHostname.textContent = currentHostname || 'Site Notes';
    }
  } catch {
    currentHostname = '';
    siteHostname.textContent = 'Site Notes';
  }
}

async function loadAllNotes() {
  const response = await chrome.runtime.sendMessage({ type: 'get-all-notes' });
  allNotes = response?.notes || [];

  // Load global notepad content
  const globalNotepadNote = allNotes.find(n => n.id === 'global-notepad');
  if (globalNotepadNote) {
    globalNotepad.value = globalNotepadNote.text;
  }
}

// --- Tabs ---

function setupTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    });
  });
}

// --- Global Notepad ---

function setupNotepad() {
  let debounceTimer;
  globalNotepad.addEventListener('input', () => {
    notepadStatus.textContent = 'Typing...';
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      saveNotepadContent();
    }, settings.autoSaveInterval);
  });

  // Auto-resize textarea
  globalNotepad.addEventListener('input', autoResizeTextarea);

  previewToggle.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    const isShowing = !markdownPreview.classList.contains('hidden');
    if (isShowing) {
      markdownPreview.classList.add('hidden');
      previewToggle.textContent = 'Preview';
    } else {
      markdownPreview.innerHTML = renderMarkdown(globalNotepad.value);
      markdownPreview.classList.remove('hidden');
      previewToggle.textContent = 'Edit';
    }
  });
}

function autoResizeTextarea(e) {
  const textarea = e.target;
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
}

async function saveNotepadContent() {
  const text = globalNotepad.value;
  await chrome.runtime.sendMessage({
    type: 'save-note',
    note: { id: 'global-notepad', text, url: 'global', color: 'yellow' }
  });
  notepadStatus.textContent = 'Saved';
  setTimeout(() => { notepadStatus.textContent = 'Ready'; }, 1500);
}

// --- Markdown Rendering ---

function renderMarkdown(text) {
  if (!text) return '<p class="md-empty">Nothing to preview</p>';
  let html = escapeHtml(text);

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^## (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^# (.+)$/gm, '<h2>$1</h2>');

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Inline code
  html = html.replace(/`(.+?)`/g, '<code>$1</code>');

  // Strikethrough
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // Unordered lists
  html = html.replace(/^[\-\*] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Blockquotes
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr>');

  // Links
  html = html.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank">$1</a>');

  // Paragraphs (double newlines)
  html = html.replace(/\n\n/g, '</p><p>');
  html = '<p>' + html + '</p>';

  // Single newlines to <br>
  html = html.replace(/\n/g, '<br>');

  // Clean up empty paragraphs
  html = html.replace(/<p><\/p>/g, '');

  return html;
}

// --- Event Listeners ---

function setupEventListeners() {
  addNoteBtn.addEventListener('click', () => {
    const globalNotes = allNotes.filter(n => n.url === 'global' && n.id !== 'global-notepad');
    if (!isPaid && globalNotes.length >= FREE_NOTE_LIMIT) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    createNewNote('global');
  });

  addSiteNoteBtn.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    if (!currentHostname) return;
    createNewNote(currentHostname);
  });

  // Settings
  defaultColorSelect.addEventListener('change', () => {
    settings.defaultColor = defaultColorSelect.value;
    saveSettings();
  });

  autoSaveIntervalSelect.addEventListener('change', () => {
    settings.autoSaveInterval = parseInt(autoSaveIntervalSelect.value);
    saveSettings();
  });

  exportBtn.addEventListener('click', exportNotes);
  importBtn.addEventListener('click', () => {
    if (!isPaid) {
      shakeBanner();
      trackPaywallHit();
      return;
    }
    importFile.click();
  });
  importFile.addEventListener('change', importNotes);
  deleteAllBtn.addEventListener('click', deleteAllNotes);

  upgradeBtn?.addEventListener('click', () => {
    extpay.openPaymentPage();
  });
}

// --- Note CRUD ---

async function createNewNote(url) {
  const noteId = 'note_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
  const note = {
    id: noteId,
    text: '',
    url: url,
    color: isPaid ? settings.defaultColor : 'yellow',
    created: Date.now(),
    updated: Date.now()
  };

  await chrome.runtime.sendMessage({ type: 'save-note', note });
  await loadAllNotes();

  if (url === 'global') {
    renderGlobalNotes();
    // Auto-focus the new note for editing
    setTimeout(() => {
      const noteEl = document.querySelector(`.note-card[data-id="${noteId}"]`);
      if (noteEl) {
        noteEl.querySelector('.note-edit-btn').click();
      }
    }, 50);
  } else {
    renderSiteNotes();
    setTimeout(() => {
      const noteEl = document.querySelector(`.note-card[data-id="${noteId}"]`);
      if (noteEl) {
        noteEl.querySelector('.note-edit-btn').click();
      }
    }, 50);
  }
}

async function saveNote(note) {
  await chrome.runtime.sendMessage({ type: 'save-note', note });
  await loadAllNotes();
}

async function deleteNote(noteId) {
  await chrome.runtime.sendMessage({ type: 'delete-note', noteId });
  await loadAllNotes();
  renderGlobalNotes();
  renderSiteNotes();
}

// --- Render Global Notes ---

function renderGlobalNotes() {
  const globalNotes = allNotes.filter(n => n.url === 'global' && n.id !== 'global-notepad');

  if (!isPaid && globalNotes.length >= FREE_NOTE_LIMIT) {
    notesLimit.classList.remove('hidden');
  } else {
    notesLimit.classList.add('hidden');
  }

  if (globalNotes.length === 0) {
    notesList.innerHTML = '<div class="notes-empty">No notes yet. Click "+ New Note" to get started.</div>';
    return;
  }

  notesList.innerHTML = globalNotes.map(note => renderNoteCard(note)).join('');
  attachNoteCardListeners(notesList);
}

// --- Render Site Notes ---

function renderSiteNotes() {
  if (!isPaid) {
    siteNotesList.innerHTML = '';
    siteLocked.classList.remove('hidden');
    addSiteNoteBtn.classList.add('locked-btn');
    return;
  }

  siteLocked.classList.add('hidden');
  addSiteNoteBtn.classList.remove('locked-btn');

  const siteNotes = allNotes.filter(n => n.url === currentHostname);

  if (siteNotes.length === 0) {
    siteNotesList.innerHTML = '<div class="notes-empty">No notes for this site yet.</div>';
    return;
  }

  siteNotesList.innerHTML = siteNotes.map(note => renderNoteCard(note)).join('');
  attachNoteCardListeners(siteNotesList);
}

// --- Note Card Rendering ---

function renderNoteCard(note) {
  const title = getNoteTitle(note.text);
  const preview = getNotePreview(note.text);
  const timeAgo = getTimeAgo(note.updated);
  const borderColor = NOTE_BORDER_COLORS[note.color] || NOTE_BORDER_COLORS.yellow;
  const bgColor = NOTE_COLORS[note.color] || NOTE_COLORS.yellow;
  const isEditing = editingNoteId === note.id;

  if (isEditing) {
    return `<div class="note-card editing" data-id="${note.id}" style="border-left-color: ${borderColor}; background: ${bgColor}">
      <textarea class="note-edit-textarea" data-id="${note.id}" spellcheck="true">${escapeHtml(note.text)}</textarea>
      ${isPaid ? `<div class="note-color-picker">
        <button class="color-dot${note.color === 'yellow' ? ' active' : ''}" data-color="yellow" style="background: #f59e0b"></button>
        <button class="color-dot${note.color === 'blue' ? ' active' : ''}" data-color="blue" style="background: #3b82f6"></button>
        <button class="color-dot${note.color === 'green' ? ' active' : ''}" data-color="green" style="background: #10b981"></button>
        <button class="color-dot${note.color === 'pink' ? ' active' : ''}" data-color="pink" style="background: #ec4899"></button>
        <button class="color-dot${note.color === 'purple' ? ' active' : ''}" data-color="purple" style="background: #8b5cf6"></button>
      </div>` : ''}
      <div class="note-actions">
        <button class="note-save-btn primary-sm">Save</button>
        <button class="note-cancel-btn">Cancel</button>
      </div>
    </div>`;
  }

  return `<div class="note-card" data-id="${note.id}" style="border-left-color: ${borderColor}; background: ${bgColor}">
    <div class="note-header">
      <span class="note-title">${escapeHtml(title)}</span>
      <span class="note-time">${timeAgo}</span>
    </div>
    ${preview ? `<div class="note-preview">${escapeHtml(preview)}</div>` : ''}
    <div class="note-actions">
      <button class="note-edit-btn">Edit</button>
      <button class="note-delete-btn">Delete</button>
    </div>
  </div>`;
}

function attachNoteCardListeners(container) {
  container.querySelectorAll('.note-edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const card = e.target.closest('.note-card');
      const noteId = card.dataset.id;
      editingNoteId = noteId;
      renderGlobalNotes();
      renderSiteNotes();

      // Focus the textarea
      setTimeout(() => {
        const textarea = document.querySelector(`.note-edit-textarea[data-id="${noteId}"]`);
        if (textarea) {
          textarea.focus();
          textarea.selectionStart = textarea.value.length;
        }
      }, 50);
    });
  });

  container.querySelectorAll('.note-delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const card = e.target.closest('.note-card');
      if (confirm('Delete this note?')) {
        deleteNote(card.dataset.id);
      }
    });
  });

  container.querySelectorAll('.note-save-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const card = e.target.closest('.note-card');
      const noteId = card.dataset.id;
      const textarea = card.querySelector('.note-edit-textarea');
      const note = allNotes.find(n => n.id === noteId);
      if (note) {
        note.text = textarea.value;
        // Check for color change
        const activeColor = card.querySelector('.color-dot.active');
        if (activeColor) {
          note.color = activeColor.dataset.color;
        }
        await saveNote(note);
        trackCoreFeatureUse();
      }
      editingNoteId = null;
      renderGlobalNotes();
      renderSiteNotes();
    });
  });

  container.querySelectorAll('.note-cancel-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      editingNoteId = null;
      renderGlobalNotes();
      renderSiteNotes();
    });
  });

  container.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', (e) => {
      const picker = e.target.closest('.note-color-picker');
      picker.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
      e.target.classList.add('active');
    });
  });

  // Click to expand note card (toggle preview/full text)
  container.querySelectorAll('.note-card:not(.editing)').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.note-actions') || e.target.closest('.note-color-picker')) return;
      card.classList.toggle('expanded');
    });
  });
}

// --- Settings ---

async function saveSettings() {
  await chrome.runtime.sendMessage({ type: 'save-settings', settings });
}

// --- Export / Import ---

async function exportNotes() {
  if (!isPaid) {
    shakeBanner();
    trackPaywallHit();
    return;
  }
  const response = await chrome.runtime.sendMessage({ type: 'export-notes' });
  const data = JSON.stringify(response.notes, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `quick-notes-export-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importNotes(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (!Array.isArray(imported)) {
        alert('Invalid format: expected an array of notes.');
        return;
      }
      // Merge with existing notes
      const response = await chrome.runtime.sendMessage({ type: 'get-all-notes' });
      const existing = response?.notes || [];
      const existingIds = new Set(existing.map(n => n.id));

      for (const note of imported) {
        if (!existingIds.has(note.id)) {
          await chrome.runtime.sendMessage({ type: 'save-note', note });
        }
      }
      await loadAllNotes();
      renderGlobalNotes();
      renderSiteNotes();
      alert(`Imported ${imported.length} notes.`);
    } catch {
      alert('Failed to parse JSON file.');
    }
  };
  reader.readAsText(file);
  importFile.value = '';
}

async function deleteAllNotes() {
  if (!confirm('Delete ALL notes? This cannot be undone.')) return;
  const response = await chrome.runtime.sendMessage({ type: 'get-all-notes' });
  const notes = response?.notes || [];
  for (const note of notes) {
    await chrome.runtime.sendMessage({ type: 'delete-note', noteId: note.id });
  }
  allNotes = [];
  globalNotepad.value = '';
  renderGlobalNotes();
  renderSiteNotes();
}

// --- Helpers ---

function getNoteTitle(text) {
  if (!text) return 'Untitled Note';
  const firstLine = text.split('\n')[0].trim();
  return firstLine.substring(0, 50) || 'Untitled Note';
}

function getNotePreview(text) {
  if (!text) return '';
  const lines = text.split('\n');
  if (lines.length <= 1) return '';
  return lines.slice(1).join(' ').trim().substring(0, 100);
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function shakeBanner() {
  upgradeBanner.classList.remove('hidden');
  upgradeBanner.classList.add('shake');
  setTimeout(() => upgradeBanner.classList.remove('shake'), 500);
}

// --- Dark Mode Toggle ---
const darkToggle = document.getElementById('dark-toggle');
if (darkToggle) {
  chrome.storage.local.get('darkMode', ({ darkMode }) => {
    if (darkMode) document.body.classList.add('dark-mode');
  });
  darkToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    chrome.storage.local.set({ darkMode: document.body.classList.contains('dark-mode') });
  });
}

// --- Go ---
init();

/* ── Review Prompt System ── */
(function initReviewPrompt() {
  const EXTENSION_ID = 'YOUR_EXTENSION_ID';
  const REVIEW_URL = `https://chromewebstore.google.com/detail/${EXTENSION_ID}/reviews`;
  const MIN_USES = 5;
  const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
  const SK = {
    useCount: 'review_useCount',
    rated: 'review_rated',
    dismissed: 'review_dismissed',
    dismissedAt: 'review_dismissedAt',
    lastPaywall: 'review_lastPaywall'
  };
  chrome.storage.local.get(Object.values(SK), (data) => {
    if (data[SK.rated]) return;
    if (data[SK.dismissed]) {
      const elapsed = Date.now() - (data[SK.dismissedAt] || 0);
      if (elapsed < COOLDOWN_MS) return;
    }
    if (data[SK.lastPaywall]) {
      const since = Date.now() - data[SK.lastPaywall];
      if (since < 10 * 60 * 1000) return;
    }
    const useCount = data[SK.useCount] || 0;
    if (useCount < MIN_USES) return;
    const bar = document.getElementById('review-bar');
    if (!bar) return;
    bar.classList.remove('hidden');
    document.getElementById('review-bar-rate').href = REVIEW_URL;
    document.getElementById('review-bar-rate').addEventListener('click', () => {
      chrome.storage.local.set({ [SK.rated]: true });
      bar.classList.add('hidden');
    });
    document.getElementById('review-bar-dismiss').addEventListener('click', () => {
      chrome.storage.local.set({ [SK.dismissed]: true, [SK.dismissedAt]: Date.now() });
      bar.classList.add('hidden');
    });
  });
})();

function trackCoreFeatureUse() {
  chrome.storage.local.get('review_useCount', (data) => {
    chrome.storage.local.set({ review_useCount: (data.review_useCount || 0) + 1 });
  });
}

function trackPaywallHit() {
  chrome.storage.local.set({ review_lastPaywall: Date.now() });
}
