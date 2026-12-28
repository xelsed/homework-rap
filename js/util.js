// Small helpers every part of the app uses.
export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];

// ---------- saved settings: every key is stored as "hw:<name>" ----------
const PRE = 'hw:';
export const store = {
  // `ok` says whether a stored value is usable; anything else falls back to `d`.
  get(k, d, ok = () => true) {
    try { const v = JSON.parse(localStorage.getItem(PRE + k)); return v != null && ok(v) ? v : d; } catch { return d; }
  },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch {} },
};
// Versions up to 17 used bare names. Copied once; the originals stay, because other pages on the same site could own those names.
try {
  if (!localStorage.getItem(PRE + 'moved')) {
    for (const k of ['tasks', 'seq', 'skin', 'nudge']) {
      const v = localStorage.getItem(k);
      if (v !== null && localStorage.getItem(PRE + k) === null) localStorage.setItem(PRE + k, v);
    }
    localStorage.setItem(PRE + 'moved', '1');
  }
} catch {}

let toastT = 0;
export function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

export function query(name) { // own URL first, then the preview frame's URL
  const own = new URLSearchParams(location.search).get(name);
  if (own) return own;
  try { return new URLSearchParams(window.parent.location.search).get(name); } catch { return null; }
}

// A download that gives up after 15 seconds, body included, so loading can never hang.
export async function fetchBytes(url, opts = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(url, { ...opts, signal: stop.signal });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return await r.arrayBuffer();
  } finally { clearTimeout(t); }
}
