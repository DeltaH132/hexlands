// A stolen card flies from the victim's building beside the bandit (or their ship beside the
// pirate) along an arc into the thief's hand. The engine names the item only in the thief's and
// the victim's copy of the event, so everyone else can only ever draw a card back.
// Progress-card steals are shown by ProgressPlays and carry no steal record.
(function (root) {
  // Pure: the steals after seq `after` in a view, one per action; the copy naming the item wins.
  function fresh(v, after) {
    const bySeq = new Map();
    for (const e of v?.events || []) {
      if (!e.steal || e.seq <= after) continue;
      const have = bySeq.get(e.seq);
      if (!have || (e.steal.item && !have.item)) bySeq.set(e.seq, e.steal);
    }
    return [...bySeq.values()];
  }
  // Pure: what this seat may see on the card. Others get null (a card back) whatever arrives.
  function face(steal, me) {
    return steal.item && (me === steal.to || me === steal.from) ? steal.item : null;
  }
  function caption(v, steal) {
    const item = face(steal, v.me);
    const what = item ? '1 ' + item : 'a card';
    const who = v.me === steal.to ? 'You' : v.players[steal.to].name;
    const from = v.me === steal.from ? 'you' : v.players[steal.from].name;
    return who + ' stole ' + what + ' from ' + from;
  }
  // Pure: the board point the card leaves from (a vertex, or the middle of a ship's edge).
  function source(v, steal) {
    const B = v.board, at = steal.at;
    if (at?.kind === 'v' && B.vertices[at.id]) return { x: B.vertices[at.id].x, y: B.vertices[at.id].y };
    if (at?.kind === 'e' && B.edges[at.id]) {
      const [a, b] = B.edges[at.id].v.map((i) => B.vertices[i]);
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    const h = B.hexes[v.robber];
    return h ? { x: h.x, y: h.y } : null;
  }

  let seen = null, viewer = null;
  const timers = new Set(), live = new Set();
  function reset() {
    timers.forEach(clearTimeout); timers.clear();
    live.forEach((el) => el.remove()); live.clear();
    seen = viewer = null;
  }
  function later(fn, ms) {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
  }
  function center(el) {
    const r = el?.getBoundingClientRect();
    if (!r?.width || r.bottom < 0 || r.top > innerHeight) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function chip(cls, html, at) {
    const el = document.createElement('div');
    el.className = 'stealCard ' + cls;
    el.innerHTML = html;
    el.style.left = at.x + 'px'; el.style.top = at.y + 'px';
    document.body.append(el);
    live.add(el);
    return el;
  }
  function drop(el, ms) { later(() => { el.remove(); live.delete(el); }, ms); }

  // ui: {board, hand, players, icon}.
  function play(v, steal, ui, reduced) {
    // Keep the victim's feedback on their hand, even when the market is open.
    if (v.me === steal.from) {
      const stack = ui.hand.querySelector('.card.' + face(steal, v.me));
      if (stack && !reduced) stack.animate([{}, { filter: 'brightness(1.4)', translate: '0 -35%' }, {}],
        { duration: 650, easing: 'ease-in-out' });
      return;
    }
    const matrix = ui.board.getScreenCTM(), spot = source(v, steal);
    // A player card's hand fan (handFans.js) when it is drawn, else the whole card.
    const seat = (p) => root.HandFans?.anchor(p) || ui.players.querySelector(`[data-player="${p}"]`);
    // No bandit on the board (Duel Isle): the card leaves the victim's player card instead.
    const from = spot ? matrix && new DOMPoint(spot.x, spot.y).matrixTransform(matrix) : center(seat(steal.from));
    if (!from) return;
    const item = face(steal, v.me);
    const mine = v.me === steal.to;
    const handCard = (r) => (r && ui.hand.querySelector('.card.' + r)) || null;
    const dest = (mine && (center(handCard(item)) || center(ui.hand))) || center(seat(steal.to)) ||
      { x: innerWidth * (steal.to + 0.5) / v.players.length, y: 40 };
    const leave = center(seat(steal.from));
    // The shared card face (mini) when it loaded, else a plain card with the resource icon.
    const CF = root.CardFace;
    const art = CF ? (item ? CF.html(item, { size: 'mini' }) : CF.back({ size: 'mini' }))
      : `<div class="stealFace${item ? '' : ' back'}" style="--seat:${v.players[steal.to]?.color || '#ffd35c'}">${item ? ui.icon(item) : ''}</div>`;
    if (reduced) {
      // Short static highlight: the card on the building, a ring at the hand it went to.
      const card = chip('still', art, from), ring = chip('ring', '', dest);
      drop(card, 900); drop(ring, 900);
      return;
    }
    const card = chip('flying', art, from);
    const dx = dest.x - from.x, dy = dest.y - from.y, lift = Math.min(90, 40 + Math.abs(dx) * 0.18);
    card.animate([
      { transform: 'translate(0,0) scale(.4) rotate(0)', opacity: 0 },
      { transform: 'translate(0,-26px) scale(1.1) rotate(-6deg)', opacity: 1, offset: 0.18 },
      { transform: `translate(${dx * 0.5}px,${dy * 0.5 - lift}px) scale(1) rotate(8deg)`, opacity: 1, offset: 0.58 },
      { transform: `translate(${dx}px,${dy}px) scale(.62) rotate(0)`, opacity: 0.2 }
    ], { duration: 1150, easing: 'ease-in-out', fill: 'both' });
    drop(card, 1200);
    if (leave) {
      const minus = chip('minus', '−1', leave);
      minus.animate([{ transform: 'translateY(4px) scale(.6)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.1)', opacity: 1, offset: 0.3 },
        { transform: 'translateY(-30px)', opacity: 0 }], { duration: 900, fill: 'both' });
      drop(minus, 950);
      seat(steal.from)?.animate([{ transform: 'none' }, { transform: 'translateY(-6px) rotate(-3deg)', filter: 'brightness(.8)' }, { transform: 'none' }], { duration: 420 });
    }
    later(() => {
      const el = mine ? handCard(item) || ui.hand : seat(steal.to);
      el?.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 320 });
    }, 1080);
  }

  // Called after the board is drawn for each view. Reconnects and seat changes don't replay.
  function sync(prev, v, ui) {
    if (!v) return reset();
    if (seen == null || v.seq < seen || viewer !== v.me) { reset(); seen = v.seq; viewer = v.me; return; }
    const steals = fresh(v, seen);
    seen = v.seq;
    if (!steals.length) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Wait for the bandit or pirate to finish gliding to its new tile (620 ms in drawBoard).
    const moved = prev && (prev.robber !== v.robber || prev.sea?.pirate !== v.sea?.pirate);
    const wait = reduced ? 0 : moved ? 660 : 80;
    steals.forEach((s, i) => {
      // The fans on the player cards change as the card leaves the victim and lands on the thief.
      if (!reduced) { root.HandFans?.hold(s.from, wait + i * 250 + 150); root.HandFans?.hold(s.to, wait + i * 250 + 1080); }
      later(() => play(v, s, ui, reduced), wait + i * 250);
    });
  }

  const api = { fresh, face, caption, source, sync, reset };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StealAnim = api;
})(typeof window === 'object' ? window : globalThis);
