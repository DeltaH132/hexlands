// Ship and harbour artwork for the board, plus the ship placement and move animations.
// Presentation only: every function returns SVG markup in board units (an edge is 1 long).
(function (root) {
  const ink = '#1d150d', wood = '#9a6232', deck = '#c99456', foam = '#e9fffb';
  const f = n => +n.toFixed(3);

  // Heading of an edge in degrees, folded so the bow points right (or up on a vertical edge).
  function heading(a, b) {
    let deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    if (deg > 90) deg -= 180;
    if (deg <= -90) deg += 180;
    if (Math.abs(deg - 90) < 1) deg = -90;
    return f(deg);
  }

  // Top-down hull along +x with a short wake trailing from the stern. Unit length about 1.
  const wake = `<g class="shipWake" fill="none" stroke="${foam}" stroke-linecap="round" opacity=".55">
      <path d="M-.44 -.08Q-.62 -.14 -.84 -.13" stroke-width=".05"/><path d="M-.44 .08Q-.62 .14 -.84 .13" stroke-width=".05"/>
      <path class="ship-fine" d="M-.5 0H-.7" stroke-width=".035" opacity=".7"/></g>`;
  const hull = (fill, inner) => `<path d="M.52 0Q.34 -.22 -.08 -.21L-.38 -.16Q-.48 0 -.38 .16L-.08 .21Q.34 .22 .52 0Z" fill="${fill}" stroke="${ink}" stroke-width=".06" stroke-linejoin="round"/>
      <path class="ship-fine" d="M.34 0Q.2 -.12 -.08 -.115L-.3 -.09Q-.35 0 -.3 .09L-.08 .115Q.2 .12 .34 0Z" fill="${inner}"/>`;

  // Upright mast and a bellied square sail centred on it, drawn after the hull so it stands up
  // whatever the heading and covers a bow-on hull as well as a side-on one.
  function rig(color, pirate) {
    const sailLine = pirate ? '#efe2bd' : ink;
    let h = `<path d="M0 .04V-.86" stroke="${ink}" stroke-width=".07" stroke-linecap="round"/>
      <path d="M-.3 -.72Q0 -.77 .3 -.72Q.37 -.45 .3 -.17Q0 -.12 -.3 -.17Q-.37 -.45 -.3 -.72Z" fill="${color}" stroke="${sailLine}" stroke-width=".055" stroke-linejoin="round"/>
      <path class="ship-fine" d="M-.36 -.74H.36M-.33 -.15H.33" stroke="${ink}" stroke-width=".05" stroke-linecap="round"/>`;
    if (pirate) h += `<g transform="translate(0 -.45)" fill="#efe2bd"><circle cy="-.03" r=".1"/><rect x="-.06" y=".04" width=".12" height=".07" rx=".02"/>
        <circle cx="-.038" cy="-.035" r=".027" fill="${color}"/><circle cx=".038" cy="-.035" r=".027" fill="${color}"/>
        <path class="ship-fine" d="M-.17 .12L.17 .2M-.17 .2L.17 .12" stroke="#efe2bd" stroke-width=".035" stroke-linecap="round"/></g>
      <path d="M0 -.86H.24L.18 -.8 .24 -.74H0Z" fill="#c0392b" stroke="${ink}" stroke-width=".03"/>`;
    else h += `<path class="ship-fine" d="M-.2 -.64Q-.24 -.45 -.2 -.25" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".04" stroke-linecap="round"/>
      <path d="M0 -.86L.22 -.8 0 -.74Z" fill="${color}" stroke="${ink}" stroke-width=".03" stroke-linejoin="round"/>`;
    return h;
  }

  // A player's ship sitting on the edge a→b. id becomes data-piece so the board can animate it.
  function ship(color, a, b, id, owner) {
    const x = f((a.x + b.x) / 2), y = f((a.y + b.y) / 2), deg = heading(a, b);
    return `<g transform="translate(${x} ${y})" pointer-events="none"><g class="shipPiece" data-piece="${id}" data-owner="${owner}" data-x="${x}" data-y="${y}" data-deg="${deg}"
      style="--dx:${f(Math.cos(deg * Math.PI / 180) * .55)}px;--dy:${f(Math.sin(deg * Math.PI / 180) * .55)}px" filter="url(#sh)">
      <g transform="scale(.66)"><g transform="scale(1 .72)"><g class="shipHull" transform="rotate(${deg})">${wake}${hull(wood, deck)}</g></g>${rig(color, false)}</g></g></g>`;
  }

  // The pirate in the same style: black hull, black sail with a skull, red pennant. Sits on a sea hex.
  function pirate(size = .9) {
    return `<g transform="scale(${size})"><g transform="scale(1 .72)"><g class="shipHull">${wake}${hull('#2a2a31', '#3e3e48')}</g></g>${rig('#141418', true)}</g>`;
  }

  // A harbour: a short plank pier from each building spot, an anchor (3:1) or the resource (2:1)
  // on a round sign, and the trade ratio on a dark tag so it reads at a glance.
  function harbour(pt, va, vb, stamp) {
    let h = '';
    for (const v of [va, vb]) {
      const x1 = f(v.x + (pt.x - v.x) * .12), y1 = f(v.y + (pt.y - v.y) * .12);
      h += `<line x1="${x1}" y1="${y1}" x2="${pt.x}" y2="${pt.y}" stroke="${ink}" stroke-width=".15" stroke-linecap="round"/>
        <line x1="${x1}" y1="${y1}" x2="${pt.x}" y2="${pt.y}" stroke="#b07a42" stroke-width=".09" stroke-linecap="round"/>
        <line class="ship-fine" x1="${x1}" y1="${y1}" x2="${pt.x}" y2="${pt.y}" stroke="#6e4720" stroke-width=".09" stroke-dasharray=".025 .07"/>`;
    }
    const ratio = pt.type === 'any' ? '3:1' : '2:1';
    const art = pt.type === 'any'
      ? `<g transform="translate(${pt.x} ${pt.y - .07})" fill="none" stroke="#24525a" stroke-width=".05" stroke-linecap="round">
          <circle cy="-.15" r=".045"/><path d="M0 -.1V.15M-.09 -.06H.09M-.15 .03Q-.13 .16 0 .16Q.13 .16 .15 .03"/></g>`
      : stamp(pt.type, pt.x, pt.y - .1, .34);
    h += `<g class="harbour" filter="url(#sh)"><title>Harbour · trade ${ratio}${pt.type === 'any' ? ' any resource' : ' ' + pt.type}</title>
      <circle cx="${pt.x}" cy="${pt.y}" r=".34" fill="#f6efe1" stroke="#6e4720" stroke-width=".045"/>${art}
      <rect x="${f(pt.x - .25)}" y="${f(pt.y + .12)}" width=".5" height=".26" rx=".13" fill="#0b4a50" stroke="#f6efe1" stroke-width=".035"/>
      <text x="${pt.x}" y="${f(pt.y + .315)}" font-size=".205" font-weight="800" text-anchor="middle" fill="#fff6d8" font-family="system-ui,sans-serif">${ratio}</text></g>`;
    return h;
  }

  // Where every ship stood before a redraw: data-piece → {owner, x, y, deg}.
  function snapshot(svg) {
    const out = new Map();
    svg.querySelectorAll('[data-owner]').forEach(el => out.set(el.dataset.piece,
      { owner: el.dataset.owner, x: +el.dataset.x, y: +el.dataset.y, deg: +el.dataset.deg }));
    return out;
  }

  // After a redraw: a ship that vanished and one that appeared for the same owner is a move, so the
  // new ship glides (and turns) from the old spot instead of sliding in. Reduced motion stays static.
  function afterDraw(svg, before) {
    if (!before) return;
    const now = [...svg.querySelectorAll('[data-owner]')];
    const added = now.filter(el => !before.has(el.dataset.piece));
    const kept = new Set(now.map(el => el.dataset.piece));
    const gone = [...before].filter(([id]) => !kept.has(id));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const el of added) {
      const from = gone.filter(([, s]) => s.owner === el.dataset.owner);
      if (from.length !== 1 || added.filter(o => o.dataset.owner === el.dataset.owner).length !== 1) continue;
      const [, s] = from[0];
      el.classList.remove('land');
      if (still || !el.animate) continue;
      const dx = s.x - +el.dataset.x, dy = s.y - +el.dataset.y;
      let turn = s.deg - +el.dataset.deg;
      if (turn > 90) turn -= 180;
      if (turn < -90) turn += 180;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px -.05px', offset: .82 }, { translate: '0px 0px' }],
        { duration: 900, easing: 'cubic-bezier(.45,.05,.3,1)' });
      el.querySelector('.shipHull')?.animate([{ rotate: `${turn}deg` }, { rotate: '0deg' }], { duration: 700, easing: 'ease-in-out' });
    }
  }

  const api = { heading, ship, pirate, harbour, snapshot, afterDraw };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ShipArt = api;
})(this);
