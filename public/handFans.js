// Card fans on the player cards: a small arc of face-down cards showing how many cards each
// player holds (resources, plus commodities in Castles & Raiders), and a second, smaller arc for
// progress cards coloured by track (or development cards in the base game). Counts only: the
// view already makes them public, and a fan never names a card.
//
// The fan elements live across renders: renderPlayers redraws the cards' HTML, then mount()
// moves each seat's fan back into its placeholder and updates it, so cards can slide in and out
// with CSS transitions when a count changes. Reduced motion just swaps the counts.
(function (root) {
  'use strict';
  const TRACKS = ['Trade', 'Politics', 'Science'];
  // Pure: how many cards to draw and where, in card widths. Up to `loose` cards spread at a fixed
  // step; past that they squeeze into the same width, up to `cap` cards (the badge has the rest).
  function layout(n, o = {}) {
    const cap = o.cap || 14, loose = o.loose || 7, step = o.step || 0.5;
    const shown = Math.max(0, Math.min(n, cap));
    const span = shown < 2 ? 0 : step * (Math.min(shown, loose) - 1);
    const gap = shown < 2 ? 0 : span / (shown - 1);
    const turn = shown < 2 ? 0 : Math.min(o.turn || 36, 7 * (shown - 1));
    const items = [];
    for (let i = 0; i < shown; i++) {
      const t = shown < 2 ? 0 : (i / (shown - 1)) * 2 - 1;
      items.push({ x: +(i * gap).toFixed(3), y: +(0.16 * t * t).toFixed(3), r: +(t * turn / 2).toFixed(2) });
    }
    return { shown, span, items };
  }
  // Pure: the cards a player holds, as fan kinds, and the warning level against the limit.
  function hand(p, limit) {
    const n = p.resCount || 0, lim = limit || 7;
    return { n, kinds: Array(n).fill('back'), level: n > lim ? 'over' : n === lim ? 'limit' : 'safe', limit: lim };
  }
  // Pure: progress cards by track in Castles & Raiders (a plain back when an older server only
  // sends the total), or development cards in the base game.
  function extra(p, ck, limit) {
    const n = p.devCount || 0;
    if (!ck) return { n, kinds: Array(n).fill('development'), level: 'safe', limit: null, ck: false };
    const by = p.progress, lim = limit || 4;
    const kinds = by ? TRACKS.flatMap(k => Array(by[k] || 0).fill(k)) : Array(n).fill('progress');
    return { n, kinds, level: n > lim ? 'over' : n === lim ? 'limit' : 'safe', limit: lim, ck: true,
      words: by ? TRACKS.filter(k => by[k]).map(k => by[k] + ' ' + k) : [] };
  }
  function handLabel(h, ck) {
    const what = ck ? 'resource and commodity' : 'resource';
    return `${h.n} ${what} card${h.n === 1 ? '' : 's'}` +
      (h.level === 'over' ? ` · over the hand limit of ${h.limit}` : h.level === 'limit' ? ` · at the hand limit of ${h.limit}` : '');
  }
  function extraLabel(x) {
    if (!x.ck) return `${x.n} development card${x.n === 1 ? '' : 's'}`;
    return 'Progress cards: ' + x.n + (x.words.length ? ' (' + x.words.join(', ') + ')' : '') +
      (x.level === 'over' ? ' · over the limit of ' + x.limit : x.level === 'limit' ? ' · at the limit of ' + x.limit : '');
  }

  // ---------- DOM ----------
  const LEAVE_MS = 420;
  // Keep in step with --fk in handFans.css: the widest fans are (2.4*fx+1) and .8*(1.4*fx+1) card widths.
  const OPTS = { hand: { cap: 14, loose: 7, step: 0.4, turn: 36 }, extra: { cap: 6, loose: 5, step: 0.35, turn: 28 } };
  let seats = [], key = null, last = null;
  const holds = new Map();
  const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function backHTML(kind) {
    const CF = root.CardFace;
    if (CF?.back) return CF.back({ size: 'fan', tone: kind === 'back' ? null : kind === 'progress' ? 'development' : kind });
    return '<div class="cf cf-fan cf-back"></div>';
  }
  function makeCard(kind) {
    const el = document.createElement('span');
    el.className = 'fanCard';
    el.dataset.kind = kind;
    el.innerHTML = backHTML(kind);
    return el;
  }
  function makeFan(cls) {
    const el = document.createElement('span');
    el.className = 'fan ' + cls;
    el.setAttribute('role', 'img');
    el.innerHTML = '<span class="fanCards"></span><b class="fanN">0</b>';
    return el;
  }
  // A card's transform in px (fw: card width, fx: horizontal squeeze), matching the CSS rule.
  const pose = (it, fw, fx, lift = 0, extra = '') =>
    `translate(${(it.x * fx * fw).toFixed(2)}px,${((it.y - lift) * fw).toFixed(2)}px) rotate(${it.r}deg)${extra}`;
  const at = c => ({ x: +c.style.getPropertyValue('--x') || 0, y: +c.style.getPropertyValue('--y') || 0, r: +c.style.getPropertyValue('--r') || 0 });
  // Bring the fan's cards to `kinds` (sorted), animating only the difference. Script animations
  // (not CSS transitions) so a redraw that moves the fan mid-slide doesn't cut it short.
  function setCards(fan, kinds, o, animate) {
    const box = fan.firstElementChild;
    const live = [...box.children].filter(c => !c.classList.contains('out'));
    const L = layout(kinds.length, o), want = kinds.slice(0, L.shown);
    let fw = 0, fx = 1;
    if (animate) {
      const cs = getComputedStyle(fan);
      fw = parseFloat(cs.getPropertyValue('--fw')) || 10; fx = parseFloat(cs.getPropertyValue('--fx')) || 1;
    }
    // Match existing cards to wanted kinds in order; leftovers leave, gaps are new.
    const pool = new Map();
    for (const c of live) { const k = c.dataset.kind; (pool.get(k) || pool.set(k, []).get(k)).push(c); }
    const next = [], fresh = new Set();
    for (const k of want) {
      const c = pool.get(k)?.shift();
      if (c) next.push(c); else { const n = makeCard(k); next.push(n); fresh.add(n); }
    }
    const leaving = [...pool.values()].flat();
    for (const c of leaving) {
      if (!animate) { c.remove(); continue; }
      c.classList.add('out');
      const it = at(c);
      const anim = c.animate([{ transform: pose(it, fw, fx), opacity: 1 }, { transform: pose(it, fw, fx, 1.3, ' scale(.7)'), opacity: 0 }],
        { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' });
      anim.onfinish = () => c.remove();
      setTimeout(() => c.remove(), LEAVE_MS + 300);
    }
    // Cards never move in the DOM; z-index gives the fan order.
    let k = 0;
    next.forEach((c, i) => {
      const it = L.items[i], was = fresh.has(c) ? null : at(c);
      c.style.setProperty('--x', it.x); c.style.setProperty('--y', it.y); c.style.setProperty('--r', it.r);
      c.style.zIndex = i + 1;
      if (!c.parentNode) box.append(c);
      if (!animate) return;
      if (!was) c.animate([{ transform: pose(it, fw, fx, 1.3, ' scale(.5)'), opacity: 0 }, { transform: pose(it, fw, fx), opacity: 1 }],
        { duration: 380, delay: k++ * 55, easing: 'cubic-bezier(.2,.8,.3,1.15)', fill: 'backwards' });
      else if (was.x !== it.x || was.y !== it.y || was.r !== it.r)
        c.animate([{ transform: pose(was, fw, fx) }, { transform: pose(it, fw, fx) }], { duration: 320, easing: 'ease-out' });
    });
    fan.style.setProperty('--span', L.span);
    fan.classList.toggle('empty', !L.shown);
    return { gained: fresh.size, lost: leaving.length };
  }
  function setLevel(fan, level) {
    fan.classList.toggle('limit', level === 'limit');
    fan.classList.toggle('over', level === 'over');
  }
  function bump(el) {
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
  }
  // container: #players. v: the view. limits: progress card limit. Call after each render.
  function mount(container, v, o = {}) {
    if (typeof document === 'undefined' || !container || !v?.players) return;
    const k = v.players.map(p => p.name).join('|') + '#' + (v.ck ? 1 : 0) + (o.viewer ?? '');
    if (k !== key) { seats = []; key = k; }
    const animate = !reducedMotion();
    last = [container, v, o];
    const now = Date.now();
    container.querySelectorAll('[data-fans]').forEach(slot => {
      const i = +slot.dataset.fans, p = v.players[i];
      if (!p) return;
      let s = seats[i];
      const first = !s;
      if (first) {
        s = seats[i] = { el: document.createElement('span'), hand: makeFan('handFan'), extra: makeFan('extraFan') };
        s.el.className = 'fans';
        s.el.append(s.hand, s.extra);
      }
      slot.replaceWith(s.el);
      const h = hand(p, v.ck ? p.safe : 7), x = extra(p, v.ck, o.progressLimit);
      // A card in flight (a steal) lands before this hand changes: keep the old count until then.
      const held = !first && (holds.get(i) || 0) > now;
      const a = held ? { gained: 0, lost: 0 } : setCards(s.hand, h.kinds, OPTS.hand, animate && !first);
      if (held) return void setCards(s.extra, x.kinds, OPTS.extra, animate);
      const b = setCards(s.extra, x.kinds, OPTS.extra, animate && !first);
      s.hand.lastElementChild.textContent = h.n;
      s.extra.lastElementChild.textContent = x.n;
      s.extra.classList.toggle('devFan', !x.ck);
      setLevel(s.hand, h.level); setLevel(s.extra, x.level);
      s.hand.setAttribute('aria-label', handLabel(h, v.ck)); s.hand.title = handLabel(h, v.ck);
      s.extra.setAttribute('aria-label', extraLabel(x)); s.extra.title = extraLabel(x);
      if (animate && !first) { if (a.gained || a.lost) bump(s.hand.lastElementChild); if (b.gained || b.lost) bump(s.extra.lastElementChild); }
    });
  }
  // Keep seat i's hand fan as it is for ms (a stolen card is still flying), then catch up.
  function hold(i, ms) {
    const until = Math.max(holds.get(i) || 0, Date.now() + ms);
    holds.set(i, until);
    setTimeout(() => {
      if (holds.get(i) !== until) return;
      holds.delete(i);
      if (last && last[0].isConnected) mountAgain();
    }, until - Date.now() + 20);
  }
  // Re-run the last mount on the fans already in place (no new placeholders needed).
  function mountAgain() {
    const [container, v, o] = last;
    seats.forEach((s, i) => { if (s?.el.isConnected) { const ph = document.createElement('span'); ph.dataset.fans = i; s.el.replaceWith(ph); } });
    mount(container, v, o);
  }
  // The hand fan of a seat (for flying cards to land on), or null.
  const anchor = i => seats[i]?.hand?.isConnected ? seats[i].hand : null;
  const reset = () => { seats = []; key = null; holds.clear(); };

  const api = { layout, hand, extra, handLabel, extraLabel, mount, anchor, hold, reset, TRACKS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HandFans = api;
})(typeof window === 'object' ? window : globalThis);
