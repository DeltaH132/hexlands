// One card face for every place a card shows: the hand, draws, steals, reveals, trade and
// discard dialogs and the rulebook. Each card has a stable id, a name, a type colour, an art
// slot and a short description of what it does.
//
// Art: public/art/cards/manifest.json lists the files that exist (for example "brick.webp").
// Only listed files are requested, so a missing picture never causes a 404. Without a file the
// slot shows an empty frame in the card's colour with the built-in icon. See
// public/art/cards/README.md for the id list and sizes.
//
// Hidden information is the caller's job: only pass a card id to a viewer who may see it.
// Everyone else gets CardFace.back().
(function (root) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Type colours: [frame, light background, ink].
  const TONE = {
    wood: ['#318168', '#b6e5bf', '#145345'], brick: ['#c55b42', '#ffc795', '#863e2e'],
    sheep: ['#85b653', '#e0eda8', '#415e2d'], wheat: ['#e9ae37', '#ffe497', '#80521a'],
    ore: ['#8093aa', '#cddce8', '#374c66'],
    paper: ['#418577', '#c8eadd', '#205844'], cloth: ['#8e559a', '#edd6fa', '#763a80'], coin: ['#4a6fae', '#b4ccec', '#263b70'],
    development: ['#19676a', '#d9efe6', '#0f4446'], points: ['#723f72', '#efdcef', '#4d2850'],
    Science: ['#20694f', '#d3eadd', '#164a38'], Trade: ['#98501d', '#f6dfc6', '#6a3812'], Politics: ['#305894', '#d6e1f3', '#203d69'],
    back: ['#0c504d', '#1d6b67', '#fff2cd']
  };
  const TYPE = {
    resource: 'Resource', commodity: 'Commodity', development: 'Development card',
    Science: 'Science · progress', Trade: 'Trade · progress', Politics: 'Politics · progress', back: 'Card back'
  };

  // Descriptions. A function gets the mode {ck, sea}; keep each to one or two short lines.
  const CARDS = [
    { id: 'wood', key: 'wood', name: 'Wood', kind: 'resource', tone: 'wood',
      text: m => m.sea ? 'Builds roads, settlements and ships.' : 'Builds roads and settlements.' },
    { id: 'brick', key: 'brick', name: 'Brick', kind: 'resource', tone: 'brick',
      text: m => m.ck ? 'Builds roads, settlements and walls.' : 'Builds roads and settlements.' },
    { id: 'sheep', key: 'sheep', name: 'Sheep', kind: 'resource', tone: 'sheep',
      text: m => 'Builds settlements' + (m.sea ? ', ships' : '') + (m.ck ? ' and knights.' : ' and development cards.') },
    { id: 'wheat', key: 'wheat', name: 'Wheat', kind: 'resource', tone: 'wheat',
      text: m => m.ck ? 'Builds settlements and cities. Activates knights.' : 'Builds settlements, cities and development cards.' },
    { id: 'ore', key: 'ore', name: 'Ore', kind: 'resource', tone: 'ore',
      text: m => m.ck ? 'Builds cities and knights. Promotes knights.' : 'Builds cities and development cards.' },
    { id: 'paper', key: 'paper', name: 'Paper', kind: 'commodity', tone: 'paper', text: () => 'Pays for Science improvements. Trades like any card.' },
    { id: 'cloth', key: 'cloth', name: 'Cloth', kind: 'commodity', tone: 'cloth', text: () => 'Pays for Trade improvements. Trades like any card.' },
    { id: 'coin', key: 'coin', name: 'Coin', kind: 'commodity', tone: 'coin', text: () => 'Pays for Politics improvements. Trades like any card.' },

    { id: 'dev-knight', key: 'knight', name: 'Knight', kind: 'development', tone: 'development', emblem: 'knight',
      text: m => (m.duel ? 'Take 1 random card from your opponent' : 'Move the ' + (m.sea ? 'bandit or pirate' : 'bandit') + ' and steal 1 card') + '. Counts toward Strongest Guard.' },
    { id: 'dev-victory-point', key: 'vp', name: 'Victory Point', kind: 'development', tone: 'points', emblem: 'vp',
      text: () => 'Worth 1 point. Stays secret until the game ends.' },
    { id: 'dev-road-crew', key: 'roadBuilding', name: 'Road Crew', kind: 'development', tone: 'development', emblem: 'roadBuilding',
      text: m => m.sea ? 'Build 2 roads or ships for free.' : 'Build 2 roads for free.' },
    { id: 'dev-bountiful-harvest', key: 'yearOfPlenty', name: 'Bountiful Harvest', kind: 'development', tone: 'development', emblem: 'yearOfPlenty',
      text: () => 'Take any 2 resources from the bank.' },
    { id: 'dev-market-corner', key: 'monopoly', name: 'Market Corner', kind: 'development', tone: 'development', emblem: 'monopoly',
      text: () => 'Name a resource. Every rival gives you all of theirs.' },
  ];
  // Progress cards (Castles & Raiders), grouped by deck. Text follows what the engine does.
  const PROGRESS = {
    Science: {
      Alchemy: 'Set both production dice before rolling. The event die stays random.',
      Crane: 'Save one commodity on an improvement.',
      Engineering: 'Build a city wall for free.',
      Invention: 'Swap two number tokens from 3–5 or 9–11 (never 2, 6, 8 or 12).',
      Irrigation: 'Collect 2 wheat for each field next to your buildings.',
      Medicine: 'Upgrade a settlement to a city for 2 ore and 1 wheat.',
      Mining: 'Collect 2 ore for each mountain next to your buildings.',
      'Road Building': { text: 'Build up to 2 roads for free.', sea: 'Build up to 2 roads or ships for free.' },
      Smithing: 'Promote up to 2 different knights for free.',
      Printing: 'Worth 1 point. Revealed as soon as you draw it.'
    },
    Trade: {
      'Commercial Harbor': 'Offer a resource to each rival for a commodity, if they have one.',
      'Guild Dues': 'Take up to 2 cards from one rival ahead of you on points.',
      Merchant: { text: 'Place the trader by your tile: +1 point and 2:1 for that resource.',
        sea: 'Place the trader on a basic tile by your building: +1 point and 2:1 there.' },
      'Merchant Fleet': 'Pick a card type to trade 2:1 with the bank this turn.',
      'Trade Monopoly': 'Name a commodity. Each rival gives you 1.',
      'Resource Monopoly': 'Name a resource. Each rival gives you up to 2.'
    },
    Politics: {
      Diplomacy: { text: 'Remove an open road. If it was yours, place it again for free.',
        sea: 'Remove an open road or ship. If it was yours, replace it for free.' },
      Encouragement: 'Activate all of your inactive knights.',
      Espionage: 'Look at a rival’s progress cards and take one.',
      Intrigue: 'Push a rival knight off a spot on your road.',
      Sabotage: 'Rivals tied with or ahead of you discard half their cards.',
      Treason: 'A rival removes a knight. You may place one of yours on your route.',
      Taxation: 'Move the bandit and steal 1 card (after the first raid).',
      Constitution: 'Worth 1 point. Revealed as soon as you draw it.',
      Wedding: 'Each rival ahead of you on points gives you 2 cards of their choice.'
    }
  };
  // Display names come from createCities.names; the key and art id stay on the engine's internal name.
  const cities = root.createCities || (typeof module === 'object' && module.exports && typeof require === 'function' ? require('./cities.js') : null);
  const shown = n => (cities && cities.names && cities.names[n]) || n;
  for (const [track, list] of Object.entries(PROGRESS)) for (const [name, t] of Object.entries(list)) {
    const text = typeof t === 'string' ? () => t : m => (m.sea && t.sea) || t.text;
    CARDS.push({ id: 'progress-' + slug(name), key: name, name: shown(name), kind: 'progress', track, tone: track, text, points: name === 'Printing' || name === 'Constitution' });
  }
  const BACK = { id: 'back', key: 'back', name: 'Card back', kind: 'back', tone: 'back', text: () => 'The back of every card.' };
  // Board tiles take art too (tile-<terrain>), drawn under the number token.
  const TILES = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'gold'].map(t => 'tile-' + t);

  const byKey = new Map(), byId = new Map();
  for (const c of CARDS.concat(BACK)) { byKey.set(c.key, c); byId.set(c.id, c); }
  // Accept an id ('dev-knight'), an engine key ('knight', 'brick') or a progress name ('Alchemy').
  const find = k => byId.get(k) || byKey.get(k) || null;

  // ---------- art manifest ----------
  let files = new Set(), loaded = false;
  const waiting = [];
  const BASE = 'art/cards/';
  function load(fetcher) {
    const get = fetcher || (typeof fetch === 'function' ? fetch : null);
    if (!get) return Promise.resolve();
    return get(BASE + 'manifest.json', { cache: 'no-cache' })
      .then(r => r.ok ? r.json() : { files: [] })
      .then(m => setManifest(m), () => setManifest({ files: [] }));
  }
  function setManifest(m) {
    const list = Array.isArray(m) ? m : Array.isArray(m?.files) ? m.files : [];
    files = new Set(list.filter(f => typeof f === 'string' && /^[a-z0-9-]+\.(webp|png)$/.test(f)));
    loaded = true;
    waiting.splice(0).forEach(fn => { try { fn(); } catch (e) { console.warn(e); } });
  }
  // Runs now if the manifest is in, otherwise once it arrives (so faces can redraw with art).
  const whenReady = fn => loaded ? fn() : waiting.push(fn);
  // The picture for a card or tile id, or null when no file is listed.
  function art(id) {
    for (const ext of ['webp', 'png']) if (files.has(id + '.' + ext)) return BASE + id + '.' + ext;
    return null;
  }

  // ---------- rendering ----------
  // Original horse and wagon for UI icons and match cards.
  const bandit = `<svg xmlns="http://www.w3.org/2000/svg" class="banditIcon" aria-hidden="true" viewBox="-52 -29 104 58" width="52" height="29">
    <g stroke="#fff1cb" stroke-width="3" stroke-linejoin="round" fill="#242131">
      <path d="M-47 12V-6C-47-34-8-34-8-6V12Z"/>
      <path d="M-36 1Q-36-23-26-23M-20 1Q-20-18-24-22" stroke="#82738a" fill="none"/>
      <path d="M-10 5L-6-12Q1-29 9-12L12 6Z"/><path d="M-3-10H6" stroke="#ffad48"/>
      <path d="M-47 1H15V12H-47Z" fill="#72432e"/>
      <circle cx="-34" cy="15" r="10"/><circle cx="-7" cy="15" r="9"/>
      <g class="caravanHorse"><path d="M11 1L28-2L34-18L38-23L41-16L49-8L46-3L39-5L36 9L42 21H35L29 11H23L17 23H10L15 10Z" fill="#432f34"/>
      <path d="M13 5L35 1" stroke="#c78c47"/></g>
      <circle class="caravanLamp" cx="7" cy="2" r="4" fill="#ffac27" stroke="none"/>
    </g>
  </svg>`;
  let icons = { icon: () => '', emblem: () => '', mode: () => ({}) };
  // The client supplies its icon artwork: icon(resource) and emblem(dev key) return SVG markup.
  function configure(o) { icons = { ...icons, ...o }; }
  const mode = m => m || icons.mode() || {};
  const describe = (k, m) => { const c = find(k); return c ? c.text(mode(m)) : ''; };
  const nameOf = k => find(k)?.name || String(k);
  const toneOf = c => TONE[c.tone] || TONE.back;
  const typeOf = c => c.points ? c.track + ' · point card' : TYPE[c.track || c.kind] || '';
  const style = c => { const [f, l, i] = toneOf(c); return `--cf:${f};--cf-light:${l};--cf-ink:${i}`; };
  // The fallback picture: a resource icon, a development emblem, or the progress deck's gate.
  function fallback(c) {
    if (c.kind === 'resource' || c.kind === 'commodity') return icons.icon(c.key);
    if (c.kind === 'development') return icons.emblem(c.emblem);
    if (c.kind === 'progress') return icons.gate || '';
    return '';
  }
  // The art slot alone: the picture when it exists, else an empty frame with the icon.
  function slot(k) {
    const c = find(k) || BACK, url = art(c.id);
    return url ? `<span class="cfArt has" style="${style(c)}"><img src="${esc(url)}" alt="" decoding="async" draggable="false"></span>`
      : `<span class="cfArt empty" style="${style(c)}"><span class="cfIcon">${fallback(c)}</span></span>`;
  }
  // size: 'full' (big portrait, always shows the description), 'small' (gallery tile), 'row'
  // (art beside the text, for lists), 'mini' (a small card, description on tap or hover).
  // opts: {count, mode, note, extra (HTML appended inside), cls}
  function html(k, opts = {}) {
    const c = find(k);
    if (!c) return back(opts);
    const size = opts.size || 'small', text = c.text(mode(opts.mode));
    const count = opts.count != null ? `<b class="cfCount">×${opts.count}</b>` : '';
    const peek = size === 'mini' ? ` data-card="${esc(c.id)}" tabindex="0" aria-label="${esc(c.name + ': ' + text)}" title="${esc(c.name + ' · ' + text)}"` : '';
    return `<div class="cf cf-${size} cf-${c.kind}${opts.cls ? ' ' + opts.cls : ''}" data-card-id="${esc(c.id)}" style="${style(c)}"${peek}>
      <div class="cfHead"><b class="cfName">${esc(c.name)}</b>${count}</div>
      ${slot(c.id)}
      <small class="cfType">${esc(typeOf(c))}</small>
      <p class="cfText">${text.includes('bandit')?bandit:''}${esc(text)}</p>${opts.note ? `<p class="cfNote">${esc(opts.note)}</p>` : ''}${opts.extra || ''}</div>`;
  }
  // opts.tone colours the back by deck (a progress track, 'development'); the art stays shared.
  function back(opts = {}) {
    const url = art('back'), tone = opts.tone && TONE[opts.tone] ? { tone: opts.tone } : BACK;
    return `<div class="cf cf-${opts.size || 'small'} cf-back${opts.tone && TONE[opts.tone] ? ' cf-tone' : ''}" role="img" aria-label="Face-down card" style="${style(tone)}">${url ? `<img class="cfBackArt" src="${esc(url)}" alt="" draggable="false">` : '<span class="cfBackMark"></span>'}</div>`;
  }
  // A gallery of every card for a mode, grouped, for the rulebook.
  function gallery(m) {
    m = mode(m);
    const groups = [['Resources', CARDS.filter(c => c.kind === 'resource')]];
    if (m.ck) {
      groups.push(['Commodities', CARDS.filter(c => c.kind === 'commodity')]);
      for (const t of Object.keys(PROGRESS)) groups.push([t + ' progress cards', CARDS.filter(c => c.track === t)]);
    } else groups.push(['Development cards', CARDS.filter(c => c.kind === 'development')]);
    return `<div class="cfGallery" role="region" tabindex="0" aria-label="Card gallery">${groups.map(([title, list]) =>
      `<section><h3>${esc(title)}</h3><div class="cfGrid">${list.map(c => html(c.id, { size: 'small', mode: m })).join('')}</div></section>`).join('')}</div>`;
  }

  // ---------- peek: tap, long-press or hover a mini card for its full face ----------
  let peekEl = null, peekFor = null, holdT = null, hoverT = null, held = false;
  function hidePeek() {
    clearTimeout(holdT); clearTimeout(hoverT);
    peekEl?.remove(); peekEl = peekFor = null;
  }
  function showPeek(target) {
    const id = target.dataset.card;
    if (!find(id) || typeof document === 'undefined') return;
    if (peekFor === target && peekEl) return;
    hidePeek();
    peekFor = target;
    peekEl = document.createElement('div');
    peekEl.className = 'cfPeek';
    peekEl.setAttribute('role', 'tooltip');
    peekEl.innerHTML = html(id, { size: 'full' });
    document.body.append(peekEl);
    const r = target.getBoundingClientRect(), p = peekEl.getBoundingClientRect();
    const x = Math.max(8, Math.min(innerWidth - p.width - 8, r.left + r.width / 2 - p.width / 2));
    const above = r.top - p.height - 10;
    const y = above >= 8 ? above : Math.min(innerHeight - p.height - 8, r.bottom + 10);
    peekEl.style.left = x + 'px'; peekEl.style.top = Math.max(8, y) + 'px';
  }
  function wirePeek(doc) {
    // Tap: cards that do nothing else on click (the hand) peek on tap; buttons peek on long-press.
    const act = t => t.closest('button,a,[data-a]');
    doc.addEventListener('pointerdown', e => {
      const t = e.target.closest?.('[data-card]');
      if (!t) { if (!e.target.closest?.('.cfPeek')) hidePeek(); return; }
      held = false;
      clearTimeout(holdT);
      holdT = setTimeout(() => { held = true; showPeek(t); }, 450);
    }, true);
    const cancel = () => clearTimeout(holdT);
    doc.addEventListener('pointerup', cancel, true);
    doc.addEventListener('pointercancel', cancel, true);
    doc.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-card]')) e.preventDefault(); }, true);
    doc.addEventListener('click', e => {
      const t = e.target.closest?.('[data-card]');
      if (!t) return;
      // A long-press already showed it; don't also trigger the button underneath.
      if (held) { held = false; e.preventDefault(); e.stopPropagation(); return; }
      if (act(t) || t.closest('button')) return;
      if (peekFor === t) hidePeek(); else showPeek(t);
    }, true);
    doc.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest?.('[data-card]');
      clearTimeout(hoverT);
      if (t) hoverT = setTimeout(() => showPeek(t), 380);
      else if (peekEl && !e.target.closest?.('.cfPeek')) hidePeek();
    });
    doc.addEventListener('focusin', e => { const t = e.target.closest?.('[data-card]'); if (t && t.matches(':focus-visible')) showPeek(t); });
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && peekEl) { e.preventDefault(); hidePeek(); } }, true);
    addEventListener('scroll', hidePeek, true);
    addEventListener('resize', hidePeek);
  }

  // ---------- reveal: a big face in the middle of the screen, for the viewer only ----------
  let revealEl = null, revealT = null, revealSeat = null;
  function dismiss() {
    clearTimeout(revealT);
    revealEl?.remove(); revealEl = null; revealSeat = null;
  }
  // opts: {title, seat, ms, note}. The caller decides who may see the face.
  function reveal(k, opts = {}) {
    if (typeof document === 'undefined' || !find(k)) return null;
    dismiss();
    const el = revealEl = document.createElement('div');
    revealSeat = opts.seat ?? null;
    el.className = 'cfReveal';
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="cfRevealBox">${opts.title ? `<div class="cfRevealTitle">${esc(opts.title)}</div>` : ''}${html(k, { size: 'full', note: opts.note })}
      <button type="button" class="cfRevealOk">OK</button></div>`;
    el.addEventListener('click', dismiss);
    document.body.append(el);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el.firstElementChild.animate([{ transform: 'scale(.5) rotate(-6deg)', opacity: 0 }, { transform: 'scale(1.04)' }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
    revealT = setTimeout(dismiss, opts.ms || 4200);
    return el;
  }
  // Pass-and-play: a reveal never stays up for the next seat.
  const forSeat = seat => { if (revealEl && revealSeat != null && revealSeat !== seat) dismiss(); hidePeek(); };

  const api = {
    bandit, CARDS, BACK, TILES, PROGRESS, TONE, find, describe, nameOf, art, slot, html, back, gallery,
    configure, load, setManifest, whenReady, reveal, dismiss, forSeat, hidePeek, slug,
    ids: () => CARDS.map(c => c.id).concat(BACK.id, TILES)
  };
  if (typeof document !== 'undefined') wirePeek(document);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CardFace = api;
})(typeof window === 'object' ? window : globalThis);
