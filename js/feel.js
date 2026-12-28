// The feel of things: press springs, the hold-to-finish gesture, confetti, Dad's nod, rolling digits.
// Only transform, opacity and their single-axis cousins move. With reduced motion nothing here moves at all.

const less = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => less.matches;
export const move = (el, frames, ms, more = {}) => (el && el.animate && !calm() ? el.animate(frames, { duration: ms, easing: 'ease-out', ...more }) : null);

// A shuffled pile to draw from. Nothing comes back before `gap` others have had their turn.
export function pile(list, gap = Math.ceil(list.length / 2)) {
  const recent = [];
  return () => {
    const open = list.filter((x) => !recent.includes(x)), x = open[Math.floor(Math.random() * open.length)];
    recent.push(x); if (recent.length > Math.min(gap, list.length - 1)) recent.shift();
    return x;
  };
}

export const shake = (el, px = 5) => move(el, [0, -1, 1, -0.7, 0.4, 0].map((k) => ({ transform: `translateX(${k * px}px)` })), 280, { easing: 'ease-in-out' });

// Paper bits from the middle of `at`, thrown inside `host`.
export function burst(host, at, n = 14) {
  if (calm() || !host || !at) return;
  const h = host.getBoundingClientRect(), r = at.getBoundingClientRect();
  for (let i = 0; i < Math.min(16, n); i++) {
    const s = document.createElement('i'), a = ((i + Math.random()) / n) * 6.28, d = r.width * 0.35 + 40 + Math.random() * 60; s.className = `bit c${i % 4}`;
    s.style.left = `${r.left - h.left + r.width / 2}px`; s.style.top = `${r.top - h.top + r.height / 2}px`; host.append(s);
    const mid = r.left + r.width / 2, x = Math.max(24 - mid, Math.min(innerWidth - 24 - mid, Math.cos(a) * d)) / 1.15, y = Math.sin(a) * d, go = move(s, [
      { transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${200 + i * 20}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x * 1.15}px,${y + 60}px) rotate(${420 + i * 20}deg)`, opacity: 0 }], 850);
    if (go) go.onfinish = go.oncancel = () => s.remove(); else s.remove();
  }
}

// Dad's head on the beat. `mood` 0 to 4: the more annoyed, the harder he nods; on a won day he sways.
let side = 1;
export function nod(el, mood, won) {
  side = -side; const down = won ? 5 : 3 + mood, turn = won ? 5 * side : 1.5 + mood * 0.5;
  move(el, [{ transform: 'none' }, { transform: `translateY(${down}%) rotate(${turn}deg)`, offset: 0.28, easing: 'ease-in-out' }, { transform: 'translateY(-1.5%)', offset: 0.7 }, { transform: 'none' }], 340);
}
export const hop = (el) => move(el, [{ transform: 'none' }, { transform: 'translateY(-9%) rotate(-5deg) scale(1.05)', offset: 0.35, easing: 'ease-in-out' }, { transform: 'translateY(2%) scale(1.02,.97)', offset: 0.75 }, { transform: 'none' }], 360);

// The clock face. `roll`: digits that changed tick over, the old one dropping out as the new one drops in.
export function digits(box, text, roll) {
  while (box.children.length > text.length) box.lastChild.remove();
  while (box.children.length < text.length) { const c = document.createElement('span'); c.append(document.createElement('b')); box.append(c); }
  [...text].forEach((ch, i) => {
    const cell = box.children[i], b = cell.firstChild, was = b.textContent; if (was === ch) return;
    b.textContent = ch; if (!roll || !was || calm()) return;
    const old = document.createElement('i'); old.textContent = was; cell.append(old);
    const go = move(old, [{ transform: 'none' }, { transform: 'translateY(105%)' }], 240, { delay: i * 25, fill: 'both' });
    if (go) go.onfinish = go.oncancel = () => old.remove(); else old.remove();
    move(b, [{ transform: 'translateY(-105%)' }, { transform: 'translateY(6%)', offset: 0.75, easing: 'ease-in-out' }, { transform: 'none' }], 280, { delay: i * 25, fill: 'backwards' });
  });
}

// Dad's pen strikes the words out: a wobbly line per row of text, wiped in by two layers that slide against each other.
export function scribble(txt) {
  if (calm()) return;
  const range = document.createRange(); range.selectNodeContents(txt.firstChild);
  const o = txt.getBoundingClientRect(), rows = [];
  for (const r of range.getClientRects()) {
    const row = rows.find((q) => Math.abs(q.top - r.top) < 4);
    if (row) { row.right = Math.max(row.right, r.right); row.left = Math.min(row.left, r.left); } else if (r.width > 1) rows.push({ top: r.top, left: r.left, right: r.right, height: r.height });
  }
  const each = 260 / Math.max(1, rows.length);
  rows.forEach((r, i) => {
    const s = document.createElement('i'), pen = document.createElement('i'), t = { delay: 170 + i * each, fill: 'both', easing: 'ease-in-out' }; s.className = 'strike'; s.append(pen);
    s.style.cssText = `left:${r.left - o.left - 3}px;top:${r.top - o.top + r.height * 0.56}px;width:${r.right - r.left + 8}px`; txt.append(s);
    move(s, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], each, t); move(pen, [{ transform: 'translateX(100%)' }, { transform: 'none' }], each, t);
  });
  setTimeout(() => txt.querySelectorAll('.strike').forEach((s) => s.remove()), 640);
}

// ---------- press and hold ----------
// needs(): does this button want a hold right now? begin() may return a function that undoes what it started (the drum roll).
// A plain click that no finger or key produced (screen reader, switch) never comes here: the caller ticks it at once.
export const HOLD = 1200;
let letGo = null; // cancels the hold in progress, if there is one
export const dropHold = () => letGo?.(true);
export function holdable(b, bar, { needs, begin, done, early }) {
  let spent = false; // the hold went through: the click and key-up that end it mean nothing any more
  const start = () => {
    letGo?.(true); spent = false; const undo = begin(), fill = move(bar, [{ transform: 'scaleX(0)' }, { transform: 'none' }], HOLD, { easing: 'linear', fill: 'both' });
    b.classList.add('holding');
    const end = () => { clearTimeout(timer); letGo = null; b.classList.remove('holding'); };
    const timer = setTimeout(() => { end(); spent = true; fill?.cancel(); if (needs()) done(); else undo?.(); }, HOLD);
    letGo = (quiet) => {
      const at = fill?.effect.getComputedTiming().progress || 0; end(); undo?.(); fill?.cancel();
      move(bar, [{ transform: `scaleX(${at})` }, { transform: 'scaleX(0)' }], 160); if (!quiet) early();
    };
  };
  let finger = false; // the last press came from a pointer
  b.addEventListener('pointerdown', (e) => { spent = false; finger = !e.button && e.isPrimary && needs(); if (finger) start(); });
  for (const n of ['pointerup', 'pointerleave']) b.addEventListener(n, () => letGo?.());
  b.addEventListener('pointercancel', () => letGo?.(true)); // the page scrolled instead
  b.addEventListener('contextmenu', (e) => { if (letGo || spent) e.preventDefault(); });
  const key = (e) => e.key === ' ' || e.key === 'Enter';
  let down = false;
  b.addEventListener('keydown', (e) => {
    if (!key(e)) return;
    if (e.repeat || down) { e.preventDefault(); return; }
    if (needs()) { e.preventDefault(); down = true; start(); }
  });
  b.addEventListener('keyup', (e) => { if (key(e) && down) { e.preventDefault(); down = false; letGo?.(); } });
  b.addEventListener('blur', () => { down = false; letGo?.(true); });
  // True if this click only marks the end of a press that the hold already dealt with.
  return (e) => { const mine = e.detail > 0 && (spent || (finger && needs())); spent = finger = false; return mine; };
}

// ---------- every button: down at once, back up with a spring ----------
export function initFeel() {
  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS shows :active only if somebody listens
  const down = new Map();
  addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('button,.plastic,.rubber'); if (!el || el.disabled) return;
    const sink = getComputedStyle(el).getPropertyValue('--sink').trim(); if (sink !== 'none') down.set(e.pointerId, [el, sink]);
  }, { capture: true, passive: true });
  const up = (e) => {
    const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId);
    const [el, sink] = p, big = 1 + Math.min(0.04, 5 / Math.max(40, el.offsetWidth)), [x, y = '0px'] = (sink || '0px').split(/\s+/);
    move(el, [{ translate: `${x} ${y}`, scale: '.98' }, { translate: `calc(${x} * -.25) calc(${y} * -.25)`, scale: `${big}`, offset: 0.55, easing: 'ease-in-out' }, { scale: '1' }], 200);
  };
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up, { capture: true, passive: true });
  addEventListener('blur', dropHold); document.addEventListener('visibilitychange', dropHold);
}
