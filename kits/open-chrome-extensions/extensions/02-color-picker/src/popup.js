// Color Picker — Popup Logic
// EyeDropper, color conversions, palette generation, contrast checker, export.

const extpay = ExtPay('color-picker-palette');

// --- State ---
let currentColor = "#000000";
let recentColors = [];
let palettes = [];
let isPaid = false;
let currentHarmony = "complementary";
let generatedPalette = [];

// --- DOM Refs ---
const pickBtn = document.getElementById("pick-btn");
const hexInput = document.getElementById("hex-input");
const hexGoBtn = document.getElementById("hex-go-btn");
const colorSwatch = document.getElementById("color-swatch");
const hexValue = document.getElementById("hex-value");
const rgbValue = document.getElementById("rgb-value");
const hslValue = document.getElementById("hsl-value");
const cmykValue = document.getElementById("cmyk-value");
const twValue = document.getElementById("tw-value");
const cssValue = document.getElementById("css-value");
const recentColorsEl = document.getElementById("recent-colors");
const fgInput = document.getElementById("fg-color");
const bgInput = document.getElementById("bg-color");
const fgSwatch = document.getElementById("fg-swatch");
const bgSwatch = document.getElementById("bg-swatch");
const contrastPreview = document.getElementById("contrast-preview");
const contrastResult = document.getElementById("contrast-result");
const paletteGenColors = document.getElementById("palette-gen-colors");
const genSaveBtn = document.getElementById("gen-save-btn");
const genCopyBtn = document.getElementById("gen-copy-btn");
const palettesEl = document.getElementById("palettes");
const savePaletteBtn = document.getElementById("save-palette-btn");
const upgradeBanner = document.getElementById("upgrade-banner");
const upgradeBtn = document.getElementById("upgrade-btn");

// ============================================================
// COLOR CONVERSION (Pure Math)
// ============================================================

function hexToRgb(hex) {
  hex = hex.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(c => c.toString(16).padStart(2, "0")).join("");
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToRgb(h, s, l) {
  h /= 360; s /= 100; l /= 100;
  let r, g, b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1/6) return p + (q - p) * 6 * t;
      if (t < 1/2) return q;
      if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

function rgbToCmyk(r, g, b) {
  if (r === 0 && g === 0 && b === 0) return { c: 0, m: 0, y: 0, k: 100 };
  let c = 1 - r / 255, m = 1 - g / 255, y = 1 - b / 255;
  const k = Math.min(c, m, y);
  c = Math.round(((c - k) / (1 - k)) * 100);
  m = Math.round(((m - k) / (1 - k)) * 100);
  y = Math.round(((y - k) / (1 - k)) * 100);
  return { c, m, y, k: Math.round(k * 100) };
}

// ============================================================
// TAILWIND COLOR MATCHING
// ============================================================

const TAILWIND_COLORS = {
  "slate-50":"#f8fafc","slate-100":"#f1f5f9","slate-200":"#e2e8f0","slate-300":"#cbd5e1","slate-400":"#94a3b8","slate-500":"#64748b","slate-600":"#475569","slate-700":"#334155","slate-800":"#1e293b","slate-900":"#0f172a","slate-950":"#020617",
  "gray-50":"#f9fafb","gray-100":"#f3f4f6","gray-200":"#e5e7eb","gray-300":"#d1d5db","gray-400":"#9ca3af","gray-500":"#6b7280","gray-600":"#4b5563","gray-700":"#374151","gray-800":"#1f2937","gray-900":"#111827","gray-950":"#030712",
  "red-50":"#fef2f2","red-100":"#fee2e2","red-200":"#fecaca","red-300":"#fca5a5","red-400":"#f87171","red-500":"#ef4444","red-600":"#dc2626","red-700":"#b91c1c","red-800":"#991b1b","red-900":"#7f1d1d","red-950":"#450a0a",
  "orange-50":"#fff7ed","orange-100":"#ffedd5","orange-200":"#fed7aa","orange-300":"#fdba74","orange-400":"#fb923c","orange-500":"#f97316","orange-600":"#ea580c","orange-700":"#c2410c","orange-800":"#9a3412","orange-900":"#7c2d12","orange-950":"#431407",
  "yellow-50":"#fefce8","yellow-100":"#fef9c3","yellow-200":"#fef08a","yellow-300":"#fde047","yellow-400":"#facc15","yellow-500":"#eab308","yellow-600":"#ca8a04","yellow-700":"#a16207","yellow-800":"#854d0e","yellow-900":"#713f12","yellow-950":"#422006",
  "green-50":"#f0fdf4","green-100":"#dcfce7","green-200":"#bbf7d0","green-300":"#86efac","green-400":"#4ade80","green-500":"#22c55e","green-600":"#16a34a","green-700":"#15803d","green-800":"#166534","green-900":"#14532d","green-950":"#052e16",
  "blue-50":"#eff6ff","blue-100":"#dbeafe","blue-200":"#bfdbfe","blue-300":"#93c5fd","blue-400":"#60a5fa","blue-500":"#3b82f6","blue-600":"#2563eb","blue-700":"#1d4ed8","blue-800":"#1e40af","blue-900":"#1e3a8a","blue-950":"#172554",
  "indigo-50":"#eef2ff","indigo-100":"#e0e7ff","indigo-200":"#c7d2fe","indigo-300":"#a5b4fc","indigo-400":"#818cf8","indigo-500":"#6366f1","indigo-600":"#4f46e5","indigo-700":"#4338ca","indigo-800":"#3730a3","indigo-900":"#312e81","indigo-950":"#1e1b4b",
  "violet-50":"#f5f3ff","violet-100":"#ede9fe","violet-200":"#ddd6fe","violet-300":"#c4b5fd","violet-400":"#a78bfa","violet-500":"#8b5cf6","violet-600":"#7c3aed","violet-700":"#6d28d9","violet-800":"#5b21b6","violet-900":"#4c1d95","violet-950":"#2e1065",
  "purple-50":"#faf5ff","purple-100":"#f3e8ff","purple-200":"#e9d5ff","purple-300":"#d8b4fe","purple-400":"#c084fc","purple-500":"#a855f7","purple-600":"#9333ea","purple-700":"#7e22ce","purple-800":"#6b21a8","purple-900":"#581c87","purple-950":"#3b0764",
  "pink-50":"#fdf2f8","pink-100":"#fce7f3","pink-200":"#fbcfe8","pink-300":"#f9a8d4","pink-400":"#f472b6","pink-500":"#ec4899","pink-600":"#db2777","pink-700":"#be185d","pink-800":"#9d174d","pink-900":"#831843","pink-950":"#500724",
  "rose-50":"#fff1f2","rose-100":"#ffe4e6","rose-200":"#fecdd3","rose-300":"#fda4af","rose-400":"#fb7185","rose-500":"#f43f5e","rose-600":"#e11d48","rose-700":"#be123c","rose-800":"#9f1239","rose-900":"#881337","rose-950":"#4c0519",
  "cyan-50":"#ecfeff","cyan-100":"#cffafe","cyan-200":"#a5f3fc","cyan-300":"#67e8f9","cyan-400":"#22d3ee","cyan-500":"#06b6d4","cyan-600":"#0891b2","cyan-700":"#0e7490","cyan-800":"#155e75","cyan-900":"#164e63","cyan-950":"#083344",
  "teal-50":"#f0fdfa","teal-100":"#ccfbf1","teal-200":"#99f6e4","teal-300":"#5eead4","teal-400":"#2dd4bf","teal-500":"#14b8a6","teal-600":"#0d9488","teal-700":"#0f766e","teal-800":"#115e59","teal-900":"#134e4a","teal-950":"#042f2e",
  "emerald-50":"#ecfdf5","emerald-100":"#d1fae5","emerald-200":"#a7f3d0","emerald-300":"#6ee7b7","emerald-400":"#34d399","emerald-500":"#10b981","emerald-600":"#059669","emerald-700":"#047857","emerald-800":"#065f46","emerald-900":"#064e3b","emerald-950":"#022c22",
  "lime-50":"#f7fee7","lime-100":"#ecfccb","lime-200":"#d9f99d","lime-300":"#bef264","lime-400":"#a3e635","lime-500":"#84cc16","lime-600":"#65a30d","lime-700":"#4d7c0f","lime-800":"#3f6212","lime-900":"#365314","lime-950":"#1a2e05",
  "amber-50":"#fffbeb","amber-100":"#fef3c7","amber-200":"#fde68a","amber-300":"#fcd34d","amber-400":"#fbbf24","amber-500":"#f59e0b","amber-600":"#d97706","amber-700":"#b45309","amber-800":"#92400e","amber-900":"#78350f","amber-950":"#451a03",
  "sky-50":"#f0f9ff","sky-100":"#e0f2fe","sky-200":"#bae6fd","sky-300":"#7dd3fc","sky-400":"#38bdf8","sky-500":"#0ea5e9","sky-600":"#0284c7","sky-700":"#0369a1","sky-800":"#075985","sky-900":"#0c4a6e","sky-950":"#082f49",
  "fuchsia-50":"#fdf4ff","fuchsia-100":"#fae8ff","fuchsia-200":"#f5d0fe","fuchsia-300":"#f0abfc","fuchsia-400":"#e879f9","fuchsia-500":"#d946ef","fuchsia-600":"#c026d3","fuchsia-700":"#a21caf","fuchsia-800":"#86198f","fuchsia-900":"#701a75","fuchsia-950":"#4a044e",
  "black":"#000000","white":"#ffffff"
};

function findClosestTailwind(hex) {
  const target = hexToRgb(hex);
  let closest = "black";
  let minDist = Infinity;

  for (const [name, twHex] of Object.entries(TAILWIND_COLORS)) {
    const c = hexToRgb(twHex);
    const dist = Math.sqrt(
      Math.pow(target.r - c.r, 2) +
      Math.pow(target.g - c.g, 2) +
      Math.pow(target.b - c.b, 2)
    );
    if (dist < minDist) {
      minDist = dist;
      closest = name;
    }
  }
  return closest;
}

// ============================================================
// WCAG CONTRAST
// ============================================================

function getRelativeLuminance({ r, g, b }) {
  const [rs, gs, bs] = [r, g, b].map(c => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(hex1, hex2) {
  const lum1 = getRelativeLuminance(hexToRgb(hex1));
  const lum2 = getRelativeLuminance(hexToRgb(hex2));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

// ============================================================
// PALETTE GENERATION (Color Theory)
// ============================================================

function generateHarmony(hex, type) {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);

  switch (type) {
    case "complementary":
      return [hex, hslToHex((h + 180) % 360, s, l)];

    case "triadic":
      return [hex, hslToHex((h + 120) % 360, s, l), hslToHex((h + 240) % 360, s, l)];

    case "analogous":
      return [
        hslToHex((h + 330) % 360, s, l),
        hex,
        hslToHex((h + 30) % 360, s, l)
      ];

    case "split":
      return [hex, hslToHex((h + 150) % 360, s, l), hslToHex((h + 210) % 360, s, l)];

    case "shades":
      return [
        hslToHex(h, s, Math.min(95, l + 30)),
        hslToHex(h, s, Math.min(85, l + 15)),
        hex,
        hslToHex(h, s, Math.max(15, l - 15)),
        hslToHex(h, s, Math.max(5, l - 30))
      ];

    default:
      return [hex];
  }
}

// ============================================================
// DISPLAY & UPDATE
// ============================================================

function displayColor(hex) {
  hex = hex.toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(hex)) return;

  currentColor = hex;
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const cmyk = rgbToCmyk(r, g, b);
  const twName = findClosestTailwind(hex);

  colorSwatch.style.backgroundColor = hex;
  hexValue.textContent = hex.toUpperCase();
  rgbValue.textContent = `rgb(${r}, ${g}, ${b})`;
  hslValue.textContent = `hsl(${h}, ${s}%, ${l}%)`;
  cmykValue.textContent = `cmyk(${cmyk.c}, ${cmyk.m}, ${cmyk.y}, ${cmyk.k})`;
  twValue.textContent = twName;
  cssValue.textContent = `--color-primary: ${hex};`;

  hexInput.value = hex;
  fgInput.value = hex;
  fgSwatch.style.backgroundColor = hex;

  addToRecent(hex);
  updateContrast();
  updatePaletteGen();
  updatePremiumState();
  trackCoreFeatureUse();
}

function updatePremiumState() {
  document.querySelectorAll(".color-row.premium").forEach(row => {
    if (isPaid) {
      row.classList.remove("locked");
    } else {
      row.classList.add("locked");
    }
  });
}

// ============================================================
// RECENT COLORS
// ============================================================

function addToRecent(hex) {
  recentColors = recentColors.filter(c => c !== hex);
  recentColors.unshift(hex);
  if (recentColors.length > 50) recentColors.pop();
  chrome.storage.local.set({ recentColors });
  renderRecentColors();
}

function renderRecentColors() {
  recentColorsEl.innerHTML = "";
  recentColors.slice(0, 24).forEach(hex => {
    const swatch = document.createElement("div");
    swatch.className = "swatch-small";
    swatch.style.backgroundColor = hex;
    swatch.title = hex.toUpperCase();
    swatch.addEventListener("click", () => displayColor(hex));
    recentColorsEl.appendChild(swatch);
  });
}

// ============================================================
// CONTRAST CHECKER
// ============================================================

function updateContrast() {
  const fg = fgInput.value;
  const bg = bgInput.value;
  if (!/^#[0-9a-f]{6}$/i.test(fg) || !/^#[0-9a-f]{6}$/i.test(bg)) return;

  fgSwatch.style.backgroundColor = fg;
  bgSwatch.style.backgroundColor = bg;
  contrastPreview.style.color = fg;
  contrastPreview.style.backgroundColor = bg;

  const ratio = getContrastRatio(fg, bg);
  const ratioEl = contrastResult.querySelector(".ratio");
  const aaEl = contrastResult.querySelector("[class*='aa-']") || contrastResult.children[1];
  const aaaEl = contrastResult.querySelector("[class*='aaa-']") || contrastResult.children[2];

  ratioEl.textContent = `${ratio.toFixed(1)}:1`;

  aaEl.textContent = ratio >= 4.5 ? "AA Pass" : ratio >= 3 ? "AA Large" : "AA Fail";
  aaEl.className = `pass ${ratio >= 4.5 ? "aa-pass" : ratio >= 3 ? "aa-large-pass" : "aa-fail"}`;

  aaaEl.textContent = ratio >= 7 ? "AAA Pass" : "AAA Fail";
  aaaEl.className = `pass ${ratio >= 7 ? "aaa-pass" : "aaa-fail"}`;
}

// ============================================================
// PALETTE GENERATION UI
// ============================================================

function updatePaletteGen() {
  generatedPalette = generateHarmony(currentColor, currentHarmony);
  renderGeneratedPalette();
}

function renderGeneratedPalette() {
  paletteGenColors.innerHTML = "";
  generatedPalette.forEach(hex => {
    const swatch = document.createElement("div");
    swatch.className = "palette-gen-swatch";
    swatch.style.backgroundColor = hex;
    swatch.title = hex.toUpperCase();
    swatch.innerHTML = `<span class="swatch-label">${hex.toUpperCase()}</span>`;
    swatch.addEventListener("click", () => displayColor(hex));
    paletteGenColors.appendChild(swatch);
  });
}

// Harmony tab clicks
document.querySelectorAll(".palette-gen-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
    document.querySelectorAll(".palette-gen-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentHarmony = tab.dataset.harmony;
    updatePaletteGen();
    trackCoreFeatureUse();
  });
});

genSaveBtn.addEventListener("click", () => {
  if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
  if (generatedPalette.length === 0) return;
  savePalette(`${currentHarmony} palette`, [...generatedPalette]);
});

genCopyBtn.addEventListener("click", async () => {
  if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
  const text = generatedPalette.join(", ");
  await navigator.clipboard.writeText(text);
  genCopyBtn.textContent = "Copied!";
  setTimeout(() => { genCopyBtn.textContent = "Copy All"; }, 1000);
});

// ============================================================
// SAVED PALETTES
// ============================================================

function savePalette(name, colors) {
  const palette = {
    id: Date.now().toString(),
    name,
    colors,
    created: Date.now()
  };
  palettes.unshift(palette);
  if (palettes.length > 20) palettes.pop();
  chrome.storage.local.set({ palettes });
  renderPalettes();
}

function deletePalette(id) {
  palettes = palettes.filter(p => p.id !== id);
  chrome.storage.local.set({ palettes });
  renderPalettes();
}

function renderPalettes() {
  if (palettes.length === 0) {
    palettesEl.innerHTML = '<div class="palettes-empty">No palettes saved</div>';
    return;
  }

  palettesEl.innerHTML = palettes.map(p => `
    <div class="palette-item" data-id="${p.id}">
      <div class="palette-header">
        <input class="palette-name" value="${escapeAttr(p.name)}" data-id="${p.id}" maxlength="30">
        <div class="palette-actions">
          <button class="copy-palette-btn" data-colors="${p.colors.join(",")}">Copy</button>
          <button class="delete-btn" data-id="${p.id}">Del</button>
        </div>
      </div>
      <div class="palette-swatches">
        ${p.colors.map(c => `<div class="palette-swatch" style="background:${c}" title="${c.toUpperCase()}" data-color="${c}"></div>`).join("")}
      </div>
    </div>
  `).join("");

  // Event delegation
  palettesEl.querySelectorAll(".palette-name").forEach(input => {
    input.addEventListener("change", () => {
      const pal = palettes.find(p => p.id === input.dataset.id);
      if (pal) {
        pal.name = input.value;
        chrome.storage.local.set({ palettes });
      }
    });
  });

  palettesEl.querySelectorAll(".copy-palette-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(btn.dataset.colors.split(",").join(", "));
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = "Copy"; }, 1000);
    });
  });

  palettesEl.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", () => deletePalette(btn.dataset.id));
  });

  palettesEl.querySelectorAll(".palette-swatch").forEach(swatch => {
    swatch.addEventListener("click", () => displayColor(swatch.dataset.color));
  });
}

savePaletteBtn.addEventListener("click", () => {
  if (!isPaid && palettes.length >= 1) { shakeBanner(); trackPaywallHit(); return; }
  savePalette("My Palette", [currentColor]);
});

// ============================================================
// EXPORT
// ============================================================

document.querySelectorAll(".export-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    if (!isPaid) { shakeBanner(); trackPaywallHit(); return; }
    if (palettes.length === 0 && generatedPalette.length === 0) {
      alert("Save or generate a palette first!");
      return;
    }

    // Use generated palette or first saved palette
    const colors = generatedPalette.length > 0 ? generatedPalette :
                   palettes.length > 0 ? palettes[0].colors : [currentColor];

    const format = btn.dataset.format;
    let output;

    switch (format) {
      case "css":
        output = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`;
        break;
      case "scss":
        output = colors.map((c, i) => `$color-${i + 1}: ${c};`).join("\n");
        break;
      case "tailwind":
        output = `module.exports = {\n  theme: {\n    extend: {\n      colors: {\n${colors.map((c, i) => `        'custom-${i + 1}': '${c}',`).join("\n")}\n      }\n    }\n  }\n}`;
        break;
      case "json":
        output = JSON.stringify(colors.reduce((acc, c, i) => {
          acc[`color-${i + 1}`] = c;
          return acc;
        }, {}), null, 2);
        break;
    }

    await navigator.clipboard.writeText(output);
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = btn.dataset.format.toUpperCase(); }, 1000);
  });
});

// ============================================================
// EYEDROPPER
// ============================================================

pickBtn.addEventListener("click", async () => {
  try {
    const eyeDropper = new EyeDropper();
    const result = await eyeDropper.open();
    displayColor(result.sRGBHex);
  } catch (err) {
    if (!window.EyeDropper) {
      alert("EyeDropper API not supported. Use Chrome 95+, Edge, or Brave.");
    }
  }
});

// ============================================================
// MANUAL HEX INPUT
// ============================================================

hexGoBtn.addEventListener("click", () => {
  let val = hexInput.value.trim();
  if (!val.startsWith("#")) val = "#" + val;
  if (/^#[0-9a-f]{6}$/i.test(val)) {
    displayColor(val);
  } else if (/^#[0-9a-f]{3}$/i.test(val)) {
    const expanded = "#" + val[1] + val[1] + val[2] + val[2] + val[3] + val[3];
    displayColor(expanded);
  }
});

hexInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") hexGoBtn.click();
});

// Color swatch click — open picker
colorSwatch.addEventListener("click", () => pickBtn.click());

// ============================================================
// COPY BUTTONS (format rows)
// ============================================================

document.querySelectorAll(".color-row .copy-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    const format = btn.dataset.copy;
    if (!isPaid && !["hex", "rgb"].includes(format)) { shakeBanner(); trackPaywallHit(); return; }

    let text;
    switch (format) {
      case "hex": text = hexValue.textContent; break;
      case "rgb": text = rgbValue.textContent; break;
      case "hsl": text = hslValue.textContent; break;
      case "cmyk": text = cmykValue.textContent; break;
      case "tailwind": text = twValue.textContent; break;
      case "cssvar": text = cssValue.textContent; break;
    }
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = "Copy"; }, 1000);
  });
});

// Contrast inputs
fgInput.addEventListener("input", updateContrast);
bgInput.addEventListener("input", updateContrast);

// ============================================================
// FREEMIUM
// ============================================================

async function checkPaymentStatus() {
  try {
    const user = await extpay.getUser();
    isPaid = user.paid;
  } catch {
    isPaid = false;
  }
  if (!isPaid) {
    upgradeBanner.classList.remove("hidden");
  } else {
    upgradeBanner.classList.add("hidden");
  }
}

function shakeBanner() {
  upgradeBanner.classList.remove("hidden");
  upgradeBanner.classList.add("shake");
  setTimeout(() => upgradeBanner.classList.remove("shake"), 500);
}

upgradeBtn?.addEventListener("click", () => {
  extpay.openPaymentPage();
});

// ============================================================
// HELPERS
// ============================================================

function escapeAttr(str) {
  return str.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ============================================================
// INIT
// ============================================================

async function init() {
  await checkPaymentStatus();

  const data = await chrome.storage.local.get(["recentColors", "palettes"]);
  recentColors = data.recentColors || [];
  palettes = data.palettes || [];

  renderRecentColors();
  renderPalettes();
  updateContrast();
  updatePremiumState();

  // Show initial palette
  updatePaletteGen();

  // Load theme preference
  const { theme } = await chrome.storage.local.get('theme');
  if (theme === 'dark') document.body.classList.add('dark-mode');
  else if (theme === 'light') document.body.classList.remove('dark-mode');
  // else: follow system preference (default)
}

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
