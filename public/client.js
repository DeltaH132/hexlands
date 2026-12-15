/* Hexlands web client */
(() => {
  'use strict';
  const E = window.HexEngine;
  const RES = E.RES;
  const EMOJI = { wood: '🌲', brick: '🧱', sheep: '🐑', wheat: '🌾', ore: '🪨', desert: '🏜️', any: '❓' };
  const TILE = {
    wood: ['#2f7a3a', '#25622e'], brick: ['#c2643a', '#a3502b'], sheep: ['#8fc45a', '#76a948'],
    wheat: ['#e8c048', '#d1a733'], ore: ['#8d96a0', '#737c86'], desert: ['#dcc48e', '#c9ae74'],
  };
  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // ---------- state ----------
  let mode = null;          // 'online' | 'local'
  let V = null;             // current view
  let me = 0;               // my seat (online) / current actor (local)
  let localState = null;
  let lastLocalActor = null;
  let ws = null, roomCode = null, roomPlayers = [], chat = [], reconnectTimer = null;
  let build = null;         // 'road' | 'settlement' | 'city'
  const ui = { offer: { give: E.emptyRes(), get: E.emptyRes() }, bankGive: 'wood', bankGet: 'brick', discard: E.emptyRes() };

  // ---------- lobby ----------
  $('nameInput').value = store.get('hx-name') || '';
  const params = new URLSearchParams(location.search);
  if (params.get('room')) $('codeInput').value = params.get('room').toUpperCase();

  function myName() {
    const n = $('nameInput').value.trim() || 'Player';
    store.set('hx-name', n);
    return n;
  }
  function show(id) {
    ['lobby', 'waiting', 'game'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  }
  $('createBtn').onclick = () => { connect({ t: 'create', name: myName() }); };
  $('joinBtn').onclick = () => {
    const code = $('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) return lobbyMsg('Enter the 4-letter code.');
    connect({ t: 'join', code, name: myName(), token: store.get('hx-token-' + code) });
  };
  $('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
  $('localBtn').onclick = () => {
    const a = myName(), b = $('p2Input').value.trim() || 'Player 2';
    mode = 'local';
    localState = E.createGame([a, b]);
    lastLocalActor = null;
    $('codeTag').textContent = 'Pass & play';
    $('chatForm').classList.add('hidden');
    show('game');
    refreshLocal();
  };
  $('copyLink').onclick = () => {
    const link = `${location.origin}${location.pathname}?room=${roomCode}`;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
      () => { $('copyLink').textContent = 'Link copied!'; setTimeout(() => ($('copyLink').textContent = 'Copy invite link'), 1500); },
      () => prompt('Copy this link:', link));
  };
  $('leaveWait').onclick = leave;
  $('menuBtn').onclick = () => { if (confirm('Leave this game? (Online games can be rejoined with the code.)')) leave(); };
  function lobbyMsg(m) { $('lobbyMsg').textContent = m; }
  function leave() {
    if (ws) { ws.onclose = null; ws.close(); ws = null; }
    clearTimeout(reconnectTimer);
    mode = null; V = null; localState = null; build = null;
    store.del('hx-active');
    history.replaceState(null, '', location.pathname);
    $('pass').classList.add('hidden'); closeModal();
    show('lobby');
  }

  // ---------- networking ----------
  function wsURL() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'; }
  function connect(first) {
    if (ws) { ws.onclose = null; ws.close(); }
    lobbyMsg('Connecting…');
    ws = new WebSocket(wsURL());
    ws.onopen = () => { ws.send(JSON.stringify(first)); };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'joined') {
        mode = 'online'; roomCode = m.code; me = m.you;
        store.set('hx-token-' + m.code, m.token);
        store.set('hx-active', m.code);
        history.replaceState(null, '', `?room=${m.code}`);
        lobbyMsg('');
      } else if (m.t === 'room') {
        roomPlayers = m.players; chat = m.chat || []; me = m.you;
        if (!m.view) {
          $('roomCode').textContent = m.code;
          show('waiting');
        } else {
          const first = !V;
          V = m.view;
          if (first) { show('game'); $('codeTag').textContent = 'Room ' + m.code; $('chatForm').classList.remove('hidden'); }
          render();
        }
      } else if (m.t === 'error') {
        if (m.fatal) { lobbyMsg(m.msg); if (!V) { store.del('hx-active'); show('lobby'); } }
        else toast(m.msg);
      } else if (m.t === 'kicked') {
        ws.onclose = null; toast(m.msg); lobbyMsg(m.msg);
      }
    };
    ws.onclose = () => {
      if (mode !== 'online' || !roomCode) { lobbyMsg('Could not reach the server.'); return; }
      toast('Connection lost — reconnecting…');
      reconnectTimer = setTimeout(() => connect({ t: 'join', code: roomCode, token: store.get('hx-token-' + roomCode), rejoinOnly: true }), 1500);
    };
  }
  // resume an online game after refresh
  const active = store.get('hx-active');
  if (active && store.get('hx-token-' + active) && (!params.get('room') || params.get('room').toUpperCase() === active)) {
    connect({ t: 'join', code: active, token: store.get('hx-token-' + active), rejoinOnly: true });
  }

  function send(action) {
    if (mode === 'local') {
      const p = E.actor(localState);
      const r = E.act(localState, p, action);
      if (!r.ok) toast(r.error);
      refreshLocal();
    } else if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'act', action }));
    } else toast('Not connected');
  }

  function refreshLocal() {
    const a = E.actor(localState);
    me = a;
    V = E.view(localState, a);
    if (localState.phase === 'over') { V = E.view(localState, a); $('pass').classList.add('hidden'); }
    else if (lastLocalActor !== null && a !== lastLocalActor) {
      $('passTitle').textContent = `${localState.players[a].name}'s turn`;
      $('pass').classList.remove('hidden');
    }
    lastLocalActor = a;
    render();
  }
  $('passBtn').onclick = () => $('pass').classList.add('hidden');

  // ---------- toast ----------
  let toastT;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  // ---------- helpers ----------
  const myTurn = () => V && V.current === me;
  const canBuildNow = () => V && V.phase === 'main' && myTurn() && V.rolled && !V.pending;
  const myPl = () => V.players[me];
  const costStr = (c) => RES.filter((k) => c[k]).map((k) => EMOJI[k].repeat(c[k])).join('');

  function targets() {
    const t = { v: [], e: [], h: [], kind: null };
    if (!V || V.phase === 'over' || !myTurn()) return t;
    if (V.phase === 'setup') {
      if (V.setup.need === 'settlement') { t.v = E.legalSettlements(V, me, true); t.kind = 'setupSettlement'; }
      else { t.e = E.legalRoads(V, me); t.kind = 'setupRoad'; }
      return t;
    }
    const pd = V.pending;
    if (pd && pd.type === 'robber') { t.h = V.board.hexes.map((_, i) => i).filter((i) => i !== V.robber); t.kind = 'moveRobber'; return t; }
    if (pd && pd.type === 'roadBuilding') { t.e = E.legalRoads(V, me); t.kind = 'buildRoad'; return t; }
    if (pd || V.trade || !V.rolled) return t;
    const pl = myPl();
    if (build === 'road' && pl.pieces.road > 0) { t.e = E.legalRoads(V, me); t.kind = 'buildRoad'; }
    if (build === 'settlement' && pl.pieces.settlement > 0) { t.v = E.legalSettlements(V, me, false); t.kind = 'buildSettlement'; }
    if (build === 'city' && pl.pieces.city > 0) { t.v = E.legalCities(V, me); t.kind = 'buildCity'; }
    return t;
  }

  // ---------- board rendering ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  function hexPoints(x, y, r = 1) {
    const pts = [];
    for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); pts.push(`${(x + r * Math.cos(a)).toFixed(3)},${(y + r * Math.sin(a)).toFixed(3)}`); }
    return pts.join(' ');
  }
  function housePath(x, y, s) {
    return `M${x - s},${y + s * .8} L${x - s},${y - s * .15} L${x},${y - s} L${x + s},${y - s * .15} L${x + s},${y + s * .8} Z`;
  }
  function cityPath(x, y, s) {
    return `M${x - s * 1.25},${y + s * .85} L${x - s * 1.25},${y - s * .1} L${x - s * .55},${y - s * .75} L${x + .1 * s},${y - s * .1} L${x + .1 * s},${y - s * .05} L${x + s * 1.25},${y - s * .05} L${x + s * 1.25},${y + s * .85} Z`;
  }

  function drawBoard() {
    const svg = $('board');
    const B = V.board, T = targets();
    let h = '';
    h += `<defs>
      <radialGradient id="tok" cx="40%" cy="35%"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#eadbb8"/></radialGradient>
      <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy=".04" stdDeviation=".04" flood-opacity=".5"/></filter>
      ${Object.entries(TILE).map(([k, [a, b]]) => `<linearGradient id="g-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}
    </defs>`;
    // island shore
    B.hexes.forEach((hx) => { h += `<polygon points="${hexPoints(hx.x, hx.y, 1.13)}" fill="#e6d3a0"/>`; });
    // ports
    B.ports.forEach((pt) => {
      const [a, b] = B.edges[pt.edge].v;
      [a, b].forEach((v) => { h += `<line x1="${pt.x}" y1="${pt.y}" x2="${B.vertices[v].x}" y2="${B.vertices[v].y}" stroke="#8a6a3a" stroke-width=".07" stroke-dasharray=".08 .06"/>`; });
      h += `<circle cx="${pt.x}" cy="${pt.y}" r=".33" fill="#f6efe1" stroke="#8a6a3a" stroke-width=".04" filter="url(#sh)"/>`;
      if (pt.type === 'any') h += `<text x="${pt.x}" y="${pt.y + .09}" font-size=".26" font-weight="700" text-anchor="middle" fill="#5a4426">3:1</text>`;
      else {
        h += `<text x="${pt.x}" y="${pt.y - .01}" font-size=".24" text-anchor="middle">${EMOJI[pt.type]}</text>`;
        h += `<text x="${pt.x}" y="${pt.y + .22}" font-size=".16" font-weight="700" text-anchor="middle" fill="#5a4426">2:1</text>`;
      }
    });
    // tiles
    B.hexes.forEach((hx, i) => {
      h += `<polygon class="hex" points="${hexPoints(hx.x, hx.y, .985)}" fill="url(#g-${hx.res})"/>`;
      h += `<text x="${hx.x}" y="${hx.y - .5}" font-size=".34" text-anchor="middle" opacity=".9">${EMOJI[hx.res]}</text>`;
      if (hx.num) {
        const hot = hx.num === 6 || hx.num === 8;
        const dim = i === V.robber ? ' opacity=".45"' : '';
        h += `<g${dim}><circle cx="${hx.x}" cy="${hx.y + .08}" r=".36" fill="url(#tok)" stroke="#b9a172" stroke-width=".025" filter="url(#sh)"/>`;
        h += `<text x="${hx.x}" y="${hx.y + .17}" font-size="${hot ? .34 : .3}" font-weight="800" text-anchor="middle" fill="${hot ? '#c0392b' : '#2a2118'}" font-family="Georgia,serif">${hx.num}</text>`;
        const n = PIPS[hx.num];
        for (let k = 0; k < n; k++) h += `<circle cx="${hx.x + (k - (n - 1) / 2) * .075}" cy="${hx.y + .3}" r=".026" fill="${hot ? '#c0392b' : '#2a2118'}"/>`;
        h += `</g>`;
      }
      if (V.dice && V.phase !== 'setup' && hx.num === V.dice[0] + V.dice[1] && i !== V.robber) {
        h += `<polygon points="${hexPoints(hx.x, hx.y, .93)}" fill="none" stroke="#fff6c8" stroke-width=".07" opacity=".9"/>`;
      }
    });
    // bandit
    const rb = B.hexes[V.robber];
    h += `<g filter="url(#sh)"><ellipse cx="${rb.x - .52}" cy="${rb.y + .25}" rx=".2" ry=".27" fill="#2b2b33"/><circle cx="${rb.x - .52}" cy="${rb.y - .1}" r=".14" fill="#2b2b33"/><ellipse cx="${rb.x - .52}" cy="${rb.y + .5}" rx=".24" ry=".07" fill="#1c1c22"/></g>`;
    // hex targets
    T.h.forEach((i) => { const hx = B.hexes[i]; h += `<polygon class="hex-target glow" data-h="${i}" points="${hexPoints(hx.x, hx.y, .95)}"/>`; });
    // roads
    for (const k in V.roads) {
      const e = B.edges[k], a = B.vertices[e.v[0]], b = B.vertices[e.v[1]];
      const sx = a.x + (b.x - a.x) * .14, sy = a.y + (b.y - a.y) * .14, ex = b.x - (b.x - a.x) * .14, ey = b.y - (b.y - a.y) * .14;
      h += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#1d150d" stroke-width=".2" stroke-linecap="round"/>`;
      h += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${V.players[V.roads[k]].color}" stroke-width=".13" stroke-linecap="round"/>`;
    }
    // edge targets
    T.e.forEach((k) => {
      const e = B.edges[k], a = B.vertices[e.v[0]], b = B.vertices[e.v[1]];
      const sx = a.x + (b.x - a.x) * .18, sy = a.y + (b.y - a.y) * .18, ex = b.x - (b.x - a.x) * .18, ey = b.y - (b.y - a.y) * .18;
      h += `<line class="e-target" data-e="${k}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}"/>`;
    });
    // buildings
    for (const k in V.buildings) {
      const b = V.buildings[k], vx = B.vertices[k], col = V.players[b.owner].color;
      const d = b.type === 'city' ? cityPath(vx.x, vx.y, .2) : housePath(vx.x, vx.y, .17);
      h += `<path d="${d}" fill="${col}" stroke="#1d150d" stroke-width=".035" stroke-linejoin="round" filter="url(#sh)"/>`;
    }
    // vertex targets
    T.v.forEach((v) => {
      const vx = B.vertices[v];
      h += `<circle class="v-target" data-v="${v}" cx="${vx.x}" cy="${vx.y}" r="${T.kind === 'buildCity' ? .27 : .14}" ${T.kind === 'buildCity' ? 'fill-opacity=".35"' : ''}/>`;
    });
    svg.innerHTML = h;
    svg.dataset.kind = T.kind || '';
  }

  $('board').addEventListener('click', (ev) => {
    const kind = $('board').dataset.kind;
    if (!kind) return;
    const el = ev.target.closest('[data-v],[data-e],[data-h]');
    if (!el) return;
    if (el.dataset.v !== undefined) send({ type: kind, v: +el.dataset.v });
    else if (el.dataset.e !== undefined) send({ type: kind, e: +el.dataset.e });
    else if (el.dataset.h !== undefined) send({ type: kind, h: +el.dataset.h });
    if (kind === 'buildSettlement' || kind === 'buildCity') build = null;
    if (kind === 'buildRoad' && !(V.pending && V.pending.type === 'roadBuilding')) build = null;
  });

  // ---------- panel rendering ----------
  function statusText() {
    if (V.phase === 'over') return [`🏆 ${V.players[V.winner].name} wins!`, V.winner === me];
    const cur = V.players[V.current].name, mine = myTurn();
    if (V.phase === 'setup') return mine ? [V.setup.need === 'settlement' ? 'Place a settlement (click a glowing corner)' : 'Place a road next to it', true] : [`${cur} is placing a ${V.setup.need}…`, false];
    const pd = V.pending;
    if (pd) {
      if (pd.type === 'discard') return pd.need[me] ? [`Discard ${pd.need[me]} cards`, true] : ['Waiting for discards…', false];
      if (pd.type === 'robber') return mine ? ['Move the bandit: click a tile', true] : [`${cur} is moving the bandit…`, false];
      if (pd.type === 'steal') return mine ? ['Choose who to steal from', true] : [`${cur} is stealing…`, false];
      if (pd.type === 'roadBuilding') return mine ? [`Place ${pd.left} free road${pd.left > 1 ? 's' : ''}`, true] : [`${cur} is building roads…`, false];
    }
    if (V.trade) return V.trade.from === me ? ['Waiting for a response to your offer…', false] : [`${V.players[V.trade.from].name} offers you a trade`, true];
    if (mine) {
      if (!V.rolled) return ['Your turn — roll the dice', true];
      if (build) return [`Click where to build a ${build}`, true];
      return ['Build, trade, or end your turn', true];
    }
    return [`${cur}'s turn`, false];
  }

  function renderPlayers() {
    $('players').innerHTML = V.players.map((p, i) => {
      const online = mode !== 'online' || !roomPlayers[i] || roomPlayers[i].online;
      const hidden = p.totalVP != null && p.totalVP !== p.vp ? `<small>${p.totalVP} with cards</small>` : '<small>points</small>';
      return `<div class="pcard ${V.current === i && V.phase !== 'over' ? 'cur' : ''}">
        <span class="pdot" style="background:${p.color}"></span>
        <div style="flex:1;min-width:0">
          <div class="pname">${esc(p.name)} ${i === me && mode === 'online' ? '<small>(you)</small>' : ''} ${online ? '' : '<span class="offline">offline</span>'}</div>
          <div class="pstats"><span title="Resource cards">🂠 ${p.resCount}</span><span title="Development cards">✦ ${p.devCount}</span><span title="Knights played">⚔ ${p.knights}</span><span title="Longest road">🛤 ${p.roadLen}</span>
          ${V.longestRoad === i ? '<span class="badge">Longest Road</span>' : ''}${V.largestArmy === i ? '<span class="badge">Largest Army</span>' : ''}</div>
        </div>
        <div class="pvp">${p.totalVP != null ? p.totalVP : p.vp}${hidden}</div>
      </div>`;
    }).join('');
  }

  function renderActions() {
    let h = '<div class="row">';
    if (V.dice) {
      const sev = V.dice[0] + V.dice[1] === 7 ? ' seven' : '';
      h += `<div class="dice"><div class="die${sev}">${V.dice[0]}</div><div class="die${sev}">${V.dice[1]}</div></div>`;
    }
    h += '<div class="grow"></div>';
    if (V.phase === 'over') {
      h += mode === 'online' ? '<button class="primary" data-a="rematch">Rematch</button>' : '<button class="primary" data-a="newLocal">New game</button>';
    } else if (V.phase === 'main' && myTurn()) {
      const pd = V.pending;
      if (!V.rolled) h += `<button class="primary" data-a="roll" ${pd ? 'disabled' : ''}>🎲 Roll</button>`;
      else h += `<button class="primary" data-a="endTurn" ${pd || V.trade ? 'disabled' : ''}>End turn</button>`;
      if (pd && pd.type === 'roadBuilding') h += '<button data-a="endRoadBuilding">Done</button>';
    }
    h += '</div>';
    if (V.pending && V.pending.type === 'steal' && myTurn()) {
      h += '<div class="row" style="margin-top:8px">' + V.pending.cands.map((c) => `<button data-a="steal" data-t="${c}">Steal from ${esc(V.players[c].name)}</button>`).join('') + '</div>';
    }
    $('actions').innerHTML = h;
  }

  function renderHand() {
    const pl = myPl();
    if (!pl.res) { $('hand').innerHTML = ''; return; }
    $('hand').innerHTML = `<div class="section"><h4>Your cards</h4><div class="hand">${RES.map((r) => `<div class="card ${pl.res[r] ? '' : 'zero'}"><div class="em">${EMOJI[r]}</div><div class="n">${pl.res[r]}</div><div class="lbl">${r}</div></div>`).join('')}</div></div>`;
  }

  function renderBuild() {
    const pl = myPl();
    if (!pl.res || V.phase !== 'main') { $('buildBox').innerHTML = ''; return; }
    const ok = canBuildNow() && !V.trade;
    const btn = (k, label, cost, extra) => {
      const afford = E.hasRes(pl.res, cost);
      const dis = !ok || !afford || extra === false;
      return `<button data-a="build" data-k="${k}" class="${build === k ? 'on' : ''}" ${dis ? 'disabled' : ''}>${label}<span class="cost">${costStr(cost)}</span></button>`;
    };
    $('buildBox').innerHTML = `<div class="section"><h4>Build</h4><div class="builds">
      ${btn('road', `Road <small>(${pl.pieces.road} left)</small>`, E.COST.road, pl.pieces.road > 0)}
      ${btn('settlement', `Settlement <small>(${pl.pieces.settlement})</small>`, E.COST.settlement, pl.pieces.settlement > 0)}
      ${btn('city', `City <small>(${pl.pieces.city})</small>`, E.COST.city, pl.pieces.city > 0)}
      ${btn('dev', `Dev card <small>(${V.devDeck})</small>`, E.COST.dev, V.devDeck > 0)}
    </div></div>`;
  }

  function renderDev() {
    const pl = myPl();
    if (!pl.dev || V.phase === 'setup') { $('devBox').innerHTML = ''; return; }
    const counts = {};
    pl.dev.forEach((c) => { counts[c] = counts[c] || { ready: 0, fresh: 0 }; counts[c].ready++; });
    pl.newDev.forEach((c) => { counts[c] = counts[c] || { ready: 0, fresh: 0 }; counts[c].fresh++; });
    const keys = Object.keys(counts);
    const canPlay = V.phase === 'main' && myTurn() && !V.pending && !V.devPlayed && !V.trade;
    const desc = { knight: 'Move the bandit & steal', vp: '+1 point (kept secret)', roadBuilding: 'Build 2 free roads', yearOfPlenty: 'Take any 2 resources', monopoly: 'Take all of one resource' };
    let h = '<div class="section"><h4>Development cards</h4>';
    if (!keys.length) h += '<div class="empty">None yet.</div>';
    else h += '<div class="devs">' + keys.map((c) => {
      const n = counts[c];
      const playable = c !== 'vp' && n.ready > 0;
      return `<div class="dev"><b>${E.DEV_NAMES[c]} ×${n.ready + n.fresh}</b><span class="new">${desc[c]}${n.fresh ? ` · ${n.fresh} new` : ''}</span>
        ${c === 'vp' ? '' : `<button class="tiny" data-a="playDev" data-c="${c}" ${canPlay && playable ? '' : 'disabled'}>Play</button>`}</div>`;
    }).join('') + '</div>';
    $('devBox').innerHTML = h + '</div>';
  }

  function stepper(side, r) {
    return `<div class="step"><button data-a="step" data-side="${side}" data-r="${r}" data-d="1">▲</button><span>${ui.offer[side][r]}</span><button data-a="step" data-side="${side}" data-r="${r}" data-d="-1">▼</button></div>`;
  }

  function renderTrade() {
    const pl = myPl();
    let h = '';
    if (V.trade) {
      const t = V.trade;
      const fmt = (r) => RES.filter((k) => r[k]).map((k) => `${r[k]} ${EMOJI[k]}`).join(' ');
      if (t.from === me) h += `<div class="offer">You offer <b>${fmt(t.give)}</b> for <b>${fmt(t.get)}</b><div class="row" style="margin-top:6px"><button data-a="cancelTrade">Withdraw</button></div></div>`;
      else {
        const can = pl.res && E.hasRes(pl.res, t.get);
        h += `<div class="offer"><b>${esc(V.players[t.from].name)}</b> gives you <b>${fmt(t.give)}</b> for your <b>${fmt(t.get)}</b>
          <div class="row" style="margin-top:6px"><button class="primary" data-a="accept" ${can ? '' : 'disabled'}>Accept</button><button data-a="decline">Decline</button>${can ? '' : '<small>You don\'t have enough</small>'}</div></div>`;
      }
    }
    if (pl.res && canBuildNow() && !V.trade) {
      const ratio = pl.ratios[ui.bankGive];
      const opt = (sel) => RES.map((r) => `<option value="${r}" ${r === sel ? 'selected' : ''}>${EMOJI[r]} ${r}</option>`).join('');
      h += `<div class="section"><h4>Trade with the bank</h4><div class="row">
        <select id="bankGive">${opt(ui.bankGive)}</select><span>×${ratio} →</span><select id="bankGet">${opt(ui.bankGet)}</select>
        <button data-a="bankTrade" ${pl.res[ui.bankGive] >= ratio && ui.bankGive !== ui.bankGet ? '' : 'disabled'}>Trade</button></div>
        <div class="empty" style="margin-top:4px">Your rates: ${RES.map((r) => `${EMOJI[r]}${pl.ratios[r]}:1`).join(' ')}</div></div>`;
      const opp = V.players.findIndex((_, i) => i !== me);
      h += `<div class="section"><h4>Offer ${esc(V.players[opp].name)} a trade</h4>
        <div class="stepgrid"><span></span>${RES.map((r) => `<span class="h">${EMOJI[r]}</span>`).join('')}
        <span>You give</span>${RES.map((r) => stepper('give', r)).join('')}
        <span>You get</span>${RES.map((r) => stepper('get', r)).join('')}</div>
        <div class="row" style="margin-top:6px"><button data-a="offer">Send offer</button><button class="ghost tiny" data-a="clearOffer">Clear</button></div></div>`;
    }
    $('tradeBox').innerHTML = h ? `<div class="trade">${h}</div>` : '';
    const g = $('bankGive'), t = $('bankGet');
    if (g) g.onchange = () => { ui.bankGive = g.value; renderTrade(); };
    if (t) t.onchange = () => { ui.bankGet = t.value; renderTrade(); };
  }

  let lastLogLen = 0;
  function renderLog() {
    const el = $('log');
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
    let lines = V.log.map((m) => `<div>${esc(m)}</div>`);
    if (mode === 'online') {
      lines = lines.concat(chat.map((c) => c.from ? `<div class="chat"><b style="color:${V.players[c.seat] ? V.players[c.seat].color : '#333'}">${esc(c.from)}:</b> ${esc(c.msg)}</div>` : `<div><i>${esc(c.msg)}</i></div>`));
    }
    el.innerHTML = lines.join('');
    if (atBottom || lines.length !== lastLogLen) el.scrollTop = el.scrollHeight;
    lastLogLen = lines.length;
  }

  // ---------- modals ----------
  function openModal(html) { $('modalCard').innerHTML = html; $('modal').classList.remove('hidden'); }
  function closeModal() { $('modal').classList.add('hidden'); $('modalCard').innerHTML = ''; }
  let modalKind = null;

  function renderDiscardModal() {
    const amt = V.pending && V.pending.type === 'discard' && V.pending.need[me];
    if (!amt) { if (modalKind === 'discard') { closeModal(); modalKind = null; } return; }
    modalKind = 'discard';
    const pl = myPl();
    RES.forEach((r) => { ui.discard[r] = Math.min(ui.discard[r], pl.res[r]); });
    const chosen = E.sumRes(ui.discard);
    openModal(`<h3>Discard ${amt} cards</h3><p>You rolled into a seven with too many cards. Choose ${amt} to give back.</p>
      <div class="stepgrid" style="grid-template-columns:repeat(5,1fr)">${RES.map((r) => `<span class="h">${EMOJI[r]}<br><small>${pl.res[r]}</small></span>`).join('')}
      ${RES.map((r) => `<div class="step"><button data-a="dstep" data-r="${r}" data-d="1">▲</button><span>${ui.discard[r]}</span><button data-a="dstep" data-r="${r}" data-d="-1">▼</button></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><span class="grow">${chosen} / ${amt} selected</span><button class="primary" data-a="discard" ${chosen === amt ? '' : 'disabled'}>Discard</button></div>`);
  }

  function pickResources(title, count, cb) {
    modalKind = 'pick';
    const picked = [];
    const draw = () => {
      openModal(`<h3>${title}</h3><div class="respick">${RES.map((r) => `<button data-pick="${r}" title="${r}">${EMOJI[r]}</button>`).join('')}</div>
        <p>${picked.length ? 'Chosen: ' + picked.map((r) => EMOJI[r]).join(' ') : `Pick ${count}.`}</p><div class="row"><div class="grow"></div><button data-a="closeModal">Cancel</button></div>`);
      $('modalCard').querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => { picked.push(b.dataset.pick); if (picked.length >= count) { closeModal(); modalKind = null; cb(picked); } else draw(); };
      });
    };
    draw();
  }

  // ---------- master render ----------
  function render() {
    if (!V) return;
    if (build && !canBuildNow()) build = null;
    drawBoard();
    const [st, mine] = statusText();
    $('status').textContent = st;
    $('status').classList.toggle('mine', !!mine);
    renderPlayers(); renderActions(); renderHand(); renderBuild(); renderDev(); renderTrade(); renderLog();
    if (modalKind !== 'pick') renderDiscardModal();
    if (V.phase !== 'over') return;
    if (!render.shownWin || render.shownWin !== V.seq) {
      render.shownWin = V.seq;
      const rows = V.players.map((p) => `<li><b style="color:${p.color}">${esc(p.name)}</b>: ${p.totalVP} points</li>`).join('');
      modalKind = 'over';
      openModal(`<h2>🏆 ${esc(V.players[V.winner].name)} wins!</h2><ul>${rows}</ul><div class="row"><div class="grow"></div><button data-a="closeModal">View board</button>${mode === 'online' ? '<button class="primary" data-a="rematch">Rematch</button>' : '<button class="primary" data-a="newLocal">New game</button>'}</div>`);
    }
  }

  // ---------- clicks ----------
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    switch (a) {
      case 'roll': send({ type: 'roll' }); break;
      case 'endTurn': build = null; send({ type: 'endTurn' }); break;
      case 'endRoadBuilding': send({ type: 'endRoadBuilding' }); break;
      case 'steal': send({ type: 'steal', target: +b.dataset.t }); break;
      case 'build': {
        const k = b.dataset.k;
        if (k === 'dev') { send({ type: 'buyDev' }); break; }
        build = build === k ? null : k;
        render();
        break;
      }
      case 'playDev': {
        const c = b.dataset.c;
        if (c === 'yearOfPlenty') pickResources('Bountiful Harvest: take 2 resources', 2, (p) => send({ type: 'playDev', card: c, r1: p[0], r2: p[1] }));
        else if (c === 'monopoly') pickResources('Market Corner: take every card of…', 1, (p) => send({ type: 'playDev', card: c, r: p[0] }));
        else send({ type: 'playDev', card: c });
        break;
      }
      case 'bankTrade': send({ type: 'bankTrade', give: ui.bankGive, get: ui.bankGet }); break;
      case 'step': {
        const s = b.dataset.side, r = b.dataset.r, d = +b.dataset.d;
        const max = s === 'give' ? myPl().res[r] : 19;
        ui.offer[s][r] = Math.max(0, Math.min(max, ui.offer[s][r] + d));
        const other = s === 'give' ? 'get' : 'give';
        if (ui.offer[s][r] > 0) ui.offer[other][r] = 0;
        renderTrade();
        break;
      }
      case 'clearOffer': ui.offer = { give: E.emptyRes(), get: E.emptyRes() }; renderTrade(); break;
      case 'offer': send({ type: 'offerTrade', give: ui.offer.give, get: ui.offer.get }); ui.offer = { give: E.emptyRes(), get: E.emptyRes() }; break;
      case 'cancelTrade': send({ type: 'cancelTrade' }); break;
      case 'accept': send({ type: 'respondTrade', accept: true }); break;
      case 'decline': send({ type: 'respondTrade', accept: false }); break;
      case 'dstep': {
        const r = b.dataset.r, d = +b.dataset.d;
        ui.discard[r] = Math.max(0, Math.min(myPl().res[r], ui.discard[r] + d));
        renderDiscardModal();
        break;
      }
      case 'discard': send({ type: 'discard', res: { ...ui.discard } }); ui.discard = E.emptyRes(); closeModal(); modalKind = null; break;
      case 'closeModal': closeModal(); modalKind = null; break;
      case 'rematch': closeModal(); modalKind = null; if (ws) ws.send(JSON.stringify({ t: 'rematch' })); break;
      case 'newLocal': {
        closeModal(); modalKind = null;
        const names = localState.players.map((p) => p.name);
        const first = (localState.setup.order[0] + 1) % 2;
        localState = E.createGame(names, { first });
        lastLocalActor = null; render.shownWin = null;
        refreshLocal();
        break;
      }
    }
  });

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const m = $('chatInput').value.trim();
    if (m && ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'chat', msg: m }));
    $('chatInput').value = '';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (build) { build = null; render(); } }
  });
})();
