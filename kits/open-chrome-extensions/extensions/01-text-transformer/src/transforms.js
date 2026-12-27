// Text Transformer — Shared Transform Functions
// Used by background.js, popup.js, and content.js.

const TRANSFORMS = {
  // --- Case Transforms ---
  uppercase:     { label: "UPPERCASE",      group: "case", free: true },
  lowercase:     { label: "lowercase",      group: "case", free: true },
  titlecase:     { label: "Title Case",     group: "case", free: true },
  sentencecase:  { label: "Sentence case",  group: "case", free: false },
  camelcase:     { label: "camelCase",      group: "case", free: false },
  pascalcase:    { label: "PascalCase",     group: "case", free: false },
  snakecase:     { label: "snake_case",     group: "case", free: false },
  kebabcase:     { label: "kebab-case",     group: "case", free: false },
  constantcase:  { label: "CONSTANT_CASE",  group: "case", free: false },
  dotcase:       { label: "dot.case",       group: "case", free: false },
  pathcase:      { label: "path/case",      group: "case", free: false },
  headercase:    { label: "Header-Case",    group: "case", free: false },

  // --- Text Operations ---
  trim:          { label: "Trim Spaces",        group: "text", free: true },
  wordcount:     { label: "Word Count",          group: "text", free: true },
  reverse:       { label: "Reverse",             group: "text", free: false },
  sortlines:     { label: "Sort Lines",          group: "text", free: false },
  deduplines:    { label: "Dedup Lines",         group: "text", free: false },
  removebreaks:  { label: "Remove Line Breaks",  group: "text", free: false },
  numberlines:   { label: "Number Lines",         group: "text", free: false },
  stripmarkdown: { label: "Strip Markdown",       group: "text", free: false },
  rot13:         { label: "ROT13",                group: "text", free: false },

  // --- Encode / Decode ---
  base64enc:  { label: "Base64 Encode",  group: "encode", free: false },
  base64dec:  { label: "Base64 Decode",  group: "encode", free: false },
  urlenc:     { label: "URL Encode",     group: "encode", free: false },
  urldec:     { label: "URL Decode",     group: "encode", free: false },
  htmlesc:    { label: "HTML Escape",    group: "encode", free: false },
  htmlunesc:  { label: "HTML Unescape",  group: "encode", free: false },

  // --- JSON ---
  jsonpretty: { label: "JSON Prettify",  group: "json", free: false },
  jsonmin:    { label: "JSON Minify",    group: "json", free: false },

  // --- Extract ---
  extractemails:  { label: "Extract Emails",   group: "extract", free: false },
  extracturls:    { label: "Extract URLs",      group: "extract", free: false },
  extractnumbers: { label: "Extract Numbers",   group: "extract", free: false },

  // --- Hash (Web Crypto) ---
  sha256:  { label: "SHA-256 Hash",  group: "hash", free: false },
  md5:     { label: "MD5 Hash",      group: "hash", free: false },
};

const FREE_TRANSFORMS = new Set(
  Object.entries(TRANSFORMS).filter(([_, v]) => v.free).map(([k]) => k)
);

function applyTransform(id, text) {
  switch (id) {
    // --- Case ---
    case "uppercase":
      return text.toUpperCase();
    case "lowercase":
      return text.toLowerCase();
    case "titlecase":
      return text.replace(/\w\S*/g, (w) =>
        w.charAt(0).toUpperCase() + w.substr(1).toLowerCase()
      );
    case "sentencecase":
      return text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
    case "camelcase":
      return text.toLowerCase().replace(/[-_.\s/]+(.)?/g, (_, c) => c ? c.toUpperCase() : "");
    case "pascalcase": {
      const camel = text.toLowerCase().replace(/[-_.\s/]+(.)?/g, (_, c) => c ? c.toUpperCase() : "");
      return camel.charAt(0).toUpperCase() + camel.slice(1);
    }
    case "snakecase":
      return text.replace(/[\s\-./]+/g, "_").replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
    case "kebabcase":
      return text.replace(/[\s_./]+/g, "-").replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    case "constantcase":
      return text.replace(/[\s\-./]+/g, "_").replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    case "dotcase":
      return text.replace(/[\s\-_/]+/g, ".").replace(/([a-z])([A-Z])/g, "$1.$2").toLowerCase();
    case "pathcase":
      return text.replace(/[\s\-_.]+/g, "/").replace(/([a-z])([A-Z])/g, "$1/$2").toLowerCase();
    case "headercase":
      return text.replace(/[\s_./]+/g, "-").replace(/([a-z])([A-Z])/g, "$1-$2")
        .split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join("-");

    // --- Text Operations ---
    case "trim":
      return text.replace(/\s+/g, " ").trim();
    case "reverse":
      return [...text].reverse().join("");
    case "sortlines":
      return text.split("\n").sort((a, b) => a.localeCompare(b)).join("\n");
    case "deduplines":
      return [...new Set(text.split("\n"))].join("\n");
    case "removebreaks":
      return text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
    case "numberlines":
      return text.split("\n").map((line, i) => `${i + 1}. ${line}`).join("\n");
    case "stripmarkdown":
      return text
        .replace(/#{1,6}\s*/g, "")           // headings
        .replace(/\*\*(.+?)\*\*/g, "$1")     // bold
        .replace(/\*(.+?)\*/g, "$1")         // italic
        .replace(/__(.+?)__/g, "$1")         // bold alt
        .replace(/_(.+?)_/g, "$1")           // italic alt
        .replace(/~~(.+?)~~/g, "$1")         // strikethrough
        .replace(/`{1,3}([^`]+)`{1,3}/g, "$1") // inline code
        .replace(/^\s*[-*+]\s+/gm, "")       // unordered lists
        .replace(/^\s*\d+\.\s+/gm, "")       // ordered lists
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1"); // images
    case "rot13":
      return text.replace(/[a-zA-Z]/g, (c) => {
        const base = c <= "Z" ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
      });
    case "wordcount": {
      const words = text.split(/\s+/).filter(w => w.length > 0).length;
      const chars = text.length;
      const charsNoSpace = text.replace(/\s/g, "").length;
      const lines = text.split("\n").length;
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
      const readMins = Math.max(1, Math.ceil(words / 200));
      return `Words: ${words} | Chars: ${chars} | No spaces: ${charsNoSpace} | Lines: ${lines} | Sentences: ${sentences} | ~${readMins} min read`;
    }

    // --- Encode / Decode ---
    case "base64enc":
      try { return btoa(unescape(encodeURIComponent(text))); }
      catch { return "[Error: Invalid input for Base64]"; }
    case "base64dec":
      try { return decodeURIComponent(escape(atob(text.trim()))); }
      catch { return "[Error: Invalid Base64 string]"; }
    case "urlenc":
      return encodeURIComponent(text);
    case "urldec":
      try { return decodeURIComponent(text); }
      catch { return "[Error: Invalid URL encoding]"; }
    case "htmlesc":
      return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    case "htmlunesc": {
      const el = typeof document !== "undefined" ? document.createElement("textarea") : null;
      if (el) { el.innerHTML = text; return el.value; }
      return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&#x27;/g, "'").replace(/&#x2F;/g, "/");
    }

    // --- JSON ---
    case "jsonpretty":
      try { return JSON.stringify(JSON.parse(text), null, 2); }
      catch { return "[Error: Invalid JSON]"; }
    case "jsonmin":
      try { return JSON.stringify(JSON.parse(text)); }
      catch { return "[Error: Invalid JSON]"; }

    // --- Extract ---
    case "extractemails":
      return (text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []).join("\n") || "[No emails found]";
    case "extracturls":
      return (text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g) || []).join("\n") || "[No URLs found]";
    case "extractnumbers":
      return (text.match(/-?\d+\.?\d*/g) || []).join("\n") || "[No numbers found]";

    // --- Hash ---
    case "sha256":
      return "[SHA-256: use async version]"; // handled separately
    case "md5":
      return "[MD5: use async version]"; // handled separately

    default:
      return text;
  }
}

// Async transforms (hashing needs Web Crypto)
async function applyTransformAsync(id, text) {
  if (id === "sha256") {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  if (id === "md5") {
    // Simple MD5 implementation (sufficient for text hashing, not for security)
    return md5(text);
  }
  return applyTransform(id, text);
}

// Apply a chain of transforms in sequence
function applyChain(chain, text) {
  let result = text;
  for (const id of chain) {
    result = applyTransform(id, result);
  }
  return result;
}

// Minimal MD5 for non-security text hashing
function md5(string) {
  function md5cycle(x, k) {
    let a = x[0], b = x[1], c = x[2], d = x[3];
    a = ff(a, b, c, d, k[0], 7, -680876936); d = ff(d, a, b, c, k[1], 12, -389564586);
    c = ff(c, d, a, b, k[2], 17, 606105819); b = ff(b, c, d, a, k[3], 22, -1044525330);
    a = ff(a, b, c, d, k[4], 7, -176418897); d = ff(d, a, b, c, k[5], 12, 1200080426);
    c = ff(c, d, a, b, k[6], 17, -1473231341); b = ff(b, c, d, a, k[7], 22, -45705983);
    a = ff(a, b, c, d, k[8], 7, 1770035416); d = ff(d, a, b, c, k[9], 12, -1958414417);
    c = ff(c, d, a, b, k[10], 17, -42063); b = ff(b, c, d, a, k[11], 22, -1990404162);
    a = ff(a, b, c, d, k[12], 7, 1804603682); d = ff(d, a, b, c, k[13], 12, -40341101);
    c = ff(c, d, a, b, k[14], 17, -1502002290); b = ff(b, c, d, a, k[15], 22, 1236535329);
    a = gg(a, b, c, d, k[1], 5, -165796510); d = gg(d, a, b, c, k[6], 9, -1069501632);
    c = gg(c, d, a, b, k[11], 14, 643717713); b = gg(b, c, d, a, k[0], 20, -373897302);
    a = gg(a, b, c, d, k[5], 5, -701558691); d = gg(d, a, b, c, k[10], 9, 38016083);
    c = gg(c, d, a, b, k[15], 14, -660478335); b = gg(b, c, d, a, k[4], 20, -405537848);
    a = gg(a, b, c, d, k[9], 5, 568446438); d = gg(d, a, b, c, k[14], 9, -1019803690);
    c = gg(c, d, a, b, k[3], 14, -187363961); b = gg(b, c, d, a, k[8], 20, 1163531501);
    a = gg(a, b, c, d, k[13], 5, -1444681467); d = gg(d, a, b, c, k[2], 9, -51403784);
    c = gg(c, d, a, b, k[7], 14, 1735328473); b = gg(b, c, d, a, k[12], 20, -1926607734);
    a = hh(a, b, c, d, k[5], 4, -378558); d = hh(d, a, b, c, k[8], 11, -2022574463);
    c = hh(c, d, a, b, k[11], 16, 1839030562); b = hh(b, c, d, a, k[14], 23, -35309556);
    a = hh(a, b, c, d, k[1], 4, -1530992060); d = hh(d, a, b, c, k[4], 11, 1272893353);
    c = hh(c, d, a, b, k[7], 16, -155497632); b = hh(b, c, d, a, k[10], 23, -1094730640);
    a = hh(a, b, c, d, k[13], 4, 681279174); d = hh(d, a, b, c, k[0], 11, -358537222);
    c = hh(c, d, a, b, k[3], 16, -722521979); b = hh(b, c, d, a, k[6], 23, 76029189);
    a = hh(a, b, c, d, k[9], 4, -640364487); d = hh(d, a, b, c, k[12], 11, -421815835);
    c = hh(c, d, a, b, k[15], 16, 530742520); b = hh(b, c, d, a, k[2], 23, -995338651);
    a = ii(a, b, c, d, k[0], 6, -198630844); d = ii(d, a, b, c, k[7], 10, 1126891415);
    c = ii(c, d, a, b, k[14], 15, -1416354905); b = ii(b, c, d, a, k[5], 21, -57434055);
    a = ii(a, b, c, d, k[12], 6, 1700485571); d = ii(d, a, b, c, k[3], 10, -1894986606);
    c = ii(c, d, a, b, k[10], 15, -1051523); b = ii(b, c, d, a, k[1], 21, -2054922799);
    a = ii(a, b, c, d, k[8], 6, 1873313359); d = ii(d, a, b, c, k[15], 10, -30611744);
    c = ii(c, d, a, b, k[6], 15, -1560198380); b = ii(b, c, d, a, k[13], 21, 1309151649);
    a = ii(a, b, c, d, k[4], 6, -145523070); d = ii(d, a, b, c, k[11], 10, -1120210379);
    c = ii(c, d, a, b, k[2], 15, 718787259); b = ii(b, c, d, a, k[9], 21, -343485551);
    x[0] = add32(a, x[0]); x[1] = add32(b, x[1]); x[2] = add32(c, x[2]); x[3] = add32(d, x[3]);
  }
  function cmn(q, a, b, x, s, t) { a = add32(add32(a, q), add32(x, t)); return add32((a << s) | (a >>> (32 - s)), b); }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t); }
  function add32(a, b) { return (a + b) & 0xFFFFFFFF; }

  const n = string.length;
  let state = [1732584193, -271733879, -1732584194, 271733878];
  let tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let i;
  for (i = 64; i <= n; i += 64) {
    const block = [];
    for (let j = 0; j < 64; j += 4)
      block.push(string.charCodeAt(i - 64 + j) | (string.charCodeAt(i - 64 + j + 1) << 8) |
        (string.charCodeAt(i - 64 + j + 2) << 16) | (string.charCodeAt(i - 64 + j + 3) << 24));
    md5cycle(state, block);
  }
  for (let j = 0; j < 16; j++) tail[j] = 0;
  for (let j = 0; j < n % 64; j++)
    tail[j >> 2] |= string.charCodeAt(i - 64 + j + (64 - n % 64 < 64 ? 0 : 64)) << ((j % 4) << 3);
  // Fix: recount from remainder
  tail = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  for (let j = i - 64 + (n % 64 === 0 ? 64 : 0), k = 0; j < n; j++, k++)
    tail[k >> 2] |= string.charCodeAt(j) << ((k % 4) << 3);
  tail[(n % 64) >> 2] |= 0x80 << (((n % 64) % 4) << 3);
  if ((n % 64) > 55) { md5cycle(state, tail); tail = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]; }
  tail[14] = n * 8;
  md5cycle(state, tail);

  const hex = "0123456789abcdef";
  let s = "";
  for (let j = 0; j < 4; j++)
    for (let k = 0; k < 4; k++)
      s += hex.charAt((state[j] >> (k * 8 + 4)) & 0xF) + hex.charAt((state[j] >> (k * 8)) & 0xF);
  return s;
}
