// Ship and harbour artwork for the board, plus the ship placement and move animations.
// Presentation only: every function returns SVG markup in board units (an edge is 1 long).
(function (root) {
  const ink = '#1d150d';
  const f = n => +n.toFixed(3);

  // Heading of an edge in degrees, folded so the bow points right (or up on a vertical edge).
  function heading(a, b) {
    let deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    if (deg > 90) deg -= 180;
    if (deg <= -90) deg += 180;
    if (Math.abs(deg - 90) < 1) deg = -90;
    return f(deg);
  }

  // The wake tracks the edge; the cutter stays upright on vertical routes.
  function cutter(color, pirate=false) {
    const canvas=pirate?'#141418':'#fff3ce';
    return `<g class="shipHull" stroke="${ink}" stroke-width="3" stroke-linejoin="round">
      <path d="M-3 8V-38" stroke-width="4"/>
      <path d="M-4 -39L19 -34L-4 -28Z" fill="${pirate?'#fa433b':color}" stroke-width="2"/>
      <path d="M-5 -32L-29 4H-5ZM1 -28Q21 -19 25 3H1Z" fill="${color}" stroke="#fff6de" stroke-width="5"/>
      <path d="M-5 -32L-29 4H-5ZM1 -28Q21 -19 25 3H1Z" fill="${color}"/>
      <path d="M3 -23Q18 -15 22 1H3Z" fill="${canvas}" stroke="none"/>
      <path d="M-32 6Q0 10 33 4L19 19H-20Z" fill="${color}" stroke="#fff6de" stroke-width="5"/>
      <path d="M-32 6Q0 10 33 4L19 19H-20Z" fill="${color}"/>
      ${pirate?'<g stroke="none" fill="#fff6de"><circle cy="-9" r="9"/><rect x="-5" y="-4" width="10" height="7"/><circle cx="-3" cy="-9" r="2.3" fill="#141418"/><circle cx="3" cy="-9" r="2.3" fill="#141418"/></g>':''}
    </g>`;
  }

  // A player's ship sitting on the edge a→b. id becomes data-piece so the board can animate it.
  function ship(color, a, b, id, owner) {
    const x = f((a.x + b.x) / 2), y = f((a.y + b.y) / 2), deg = heading(a, b);
    // A preview is not a vessel entering or leaving the board.
    const identity=id==null?'':`data-piece="${id}" data-owner="${owner}"`;
    return `<g data-seat="${owner}" transform="translate(${x} ${y})" pointer-events="none"><g class="shipPiece" ${identity} data-x="${x}" data-y="${y}" data-deg="${deg}"
      style="--dx:${f(Math.cos(deg * Math.PI / 180) * .55)}px;--dy:${f(Math.sin(deg * Math.PI / 180) * .55)}px" filter="url(#sh)">
      <path class="shipWake" transform="rotate(${deg})" d="M-.39 0H.39" stroke="#c5fff7" stroke-width=".07"/>
      <g transform="translate(0 .085) scale(.0105)">${cutter(color)}</g></g></g>`;
  }

  function pirate(size = .9) {
    return `<g transform="scale(${size}) translate(0 .11) scale(.014)">${cutter('#141418',true)}</g>`;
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
  // new ship glides from the old spot instead of sliding in. Reduced motion stays static.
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
      el.querySelector('.shipWake')?.animate([{ rotate: `${turn}deg` }, { rotate: '0deg' }], { duration: 700, easing: 'ease-in-out' });
    }
  }

  const api = { heading, cutter, ship, pirate, harbour, snapshot, afterDraw };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ShipArt = api;
})(this);
