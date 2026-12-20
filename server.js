// Hexlands server: serves the web client and runs 2–4 player online rooms over WebSockets.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const E = require('./shared/engine.js');
const wardrobe = require('./public/wardrobe.js');

const {scheduler} = require('./shared/ai/scheduler');
const {botName} = require('./shared/ai/names');
const {personalities,difficulty} = require('./shared/ai/directives');
function validBot(bot) {
  return typeof bot?.personality === 'string' && Object.hasOwn(personalities,bot.personality) &&
    typeof bot.difficulty === 'string' && Object.hasOwn(difficulty,bot.difficulty);
}

const PORT = process.env.PORT || 3000;
const built = process.argv.includes('--built');
const PUBLIC = path.join(__dirname, built ? 'dist-client' : 'public');
const audioTypes={'.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
const MIME = {
  ...audioTypes,
  '.webm':'audio/webm',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.json': 'application/json',
};

function sendFile(res, fp) {
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const cache=audioTypes[path.extname(fp)]?'public, max-age=31536000, immutable':'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': cache });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { url = '/'; }
  // TV mode. /tv is the shared screen and /play/ is the phone door: the same client, with every
  // phone asset under the one /play/ prefix so a proxy can open that path alone to guests.
  if (url === '/play') {
    const query = req.url.indexOf('?');
    res.writeHead(302,{Location:'/play/'+(query<0?'':req.url.slice(query))});
    return res.end();
  }
  if (url === '/qr.js') return sendFile(res, require.resolve('qrcode-generator'));
  const offerPreview = url.match(/^\/(play\/)?offer-limit\/([A-Z0-9]{4})$/);
  if (offerPreview) {
    const room = rooms.get(offerPreview[2]);
    res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
    return res.end(JSON.stringify(room && (!offerPreview[1] || room.tv) ? room.timedOffers : null));
  }
  if (url.startsWith('/play/')) url = url.slice(5);
  if (url === '/audio/themes.json') {
    const themes=[];
    for(const [ext,type] of Object.entries(audioTypes)){
      const file='audio/theme-main'+ext;
      const stat=fs.statSync(path.join(PUBLIC,file),{throwIfNoEntry:false});
      if(stat?.isFile())themes.push({type,url:file+'?v='+stat.mtimeMs+'-'+stat.size});
    }
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    return res.end(JSON.stringify(themes));
  }
  if (url === '/tv') url = '/';
  // The privacy policy is one self-contained page, so only this path has to be open to signed-out visitors.
  if (url === '/privacy') url = '/privacy.html';
  if (url === '/accessibility') url = '/accessibility.html';
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (!built && url === '/engine.js') return sendFile(res, path.join(__dirname, 'shared', 'engine.js'));
  if (!built && url === '/board3d/three.js') return sendFile(res, path.join(__dirname, 'node_modules/three/build/three.module.min.js'));
  if (url === '/') url = '/index.html';
  const fp = path.join(PUBLIC, path.normalize(url));
  if (!fp.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  sendFile(res, fp);
});

// ---------- rooms ----------
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  let c;
  do { c = Array.from({ length: 4 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join(''); } while (rooms.has(c));
  return c;
}
const clean = (s, n = 20) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);

function sendTo(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

const schedule = scheduler(rooms,broadcast);
const {banter}=require('./shared/ai/banter');
const createEmoteLimit = require('./public/emoteLimit');
const idleRooms = require('./shared/idle');
// ---------- TV rooms ----------
// A TV room has a host screen that is not a seat: it gets the spectator view and the host
// controls. Phones join by code and get a per-seat token. room.tv marks the room, room.host is
// the screen's socket, room.hostToken lets the screen come back after a reload.
// What a connection through the phone door (/play/ws) may send. Everything else is refused.
const GUEST_TYPES = new Set(['ready', 'leaveLobby', 'join', 'act', 'chat', 'ping', 'rematch', 'tvPick', 'portrait', 'emote', 'stay']);
const PICK_KINDS = new Set(['setupSettlement','setupRoad','moveRobber','buildRoad','buildSettlement','buildCity','moveShip','cities']);
const isHost = (room, ws) => room.tv ? room.host === ws : room.sockets[0] === ws;
const seated = (room, ws) => ws.seat >= 0 && room.sockets[ws.seat] === ws;
function roomOptions(m) {
  const mode=['cities','sea'].includes(m.mode)?m.mode:'classic';
  const duel=mode==='classic' && m.map==='duel';
  return {
    // Duel Isle has no bandit, so Friendly robber is always off there.
    mode, timedOffers:m.timedOffers===true, friendlyRobber:!duel && m.friendlyRobber===true,
    capacity:!duel && [3,4].includes(m.capacity)?m.capacity:2,
    map:duel?'duel':Object.hasOwn(E.maps,m.map)?m.map:'horizon',
    diceMode:m.diceMode==='stack'?'stack':'random',
  };
}
function hostSeat(ws, room) {
  if (room.host && room.host !== ws) {
    sendTo(room.host, { t: 'kicked', msg: 'This TV room was opened on another screen.' });
    room.host.room = null;
  }
  room.host = ws;
  ws.room = room.code; ws.seat = -1;
  room.players.forEach((pl,seat)=>{if(pl.photo)sendTo(ws,{t:'portrait',seat,data:pl.photo});});
}
function unseat(room, i, msg) {
  const socket = room.sockets[i];
  if (!socket) return;
  sendTo(socket, { t: 'error', msg, fatal: true });
  socket.room = null;
  room.sockets[i] = null;
}
function closeRoom(room, msg) {
  for (const socket of [...room.sockets, room.host]) if (socket) { sendTo(socket, { t: 'error', msg, fatal: true }); socket.room = null; }
  if (room.timer) clearTimeout(room.timer);
  if (room.expiry) clearTimeout(room.expiry.timer);
  rooms.delete(room.code);
  dirty = true;
}

function broadcast(room, lastAction, {actor,previous,accepted,message}={}) {
  const speech=message || banter(room,lastAction,actor,previous,accepted);
  if (speech) {
    speech.from=room.players[speech.seat].name;
    speech.seq=room.state?.seq||0;
    room.chat.push(speech);
    if (room.chat.length>100) room.chat.shift();
  }
  schedule(room,lastAction);
  room.touched = Date.now();
  dirty = true;
  const colors=room.state?room.state.players.map(p=>p.color):seatColors(room);
  const players = room.players.map((p, j) => ({ name: p.name, ready: !!p.bot || p.ready===true, color:colors[j], ...(p.look && {look:p.look}), online: !!room.sockets[j], bot: p.bot, ...(p.open && { open: true }), ...(p.standIn && { standIn: true }) }));
  const roomFor = (i) => ({
    t: 'room', revision:room.revision, timedOffers:room.timedOffers, capacity:room.capacity, mode:room.mode,map:room.map,friendlyRobber:room.friendlyRobber,diceMode:room.diceMode, code: room.code, you: i,
    ...(room.tv && { tv: true, guestRematch: !!room.guestRematch }),
    players,
    // The host screen is no player: it gets the view that holds nobody's cards.
    view: room.state ? (i < 0 ? E.spectate(room.state) : E.view(room.state, i)) : null,
    chat: room.chat.slice(-40), speech, offerMs:room.expiry ? Math.max(0,room.expiry.until-Date.now()) : undefined,
  });
  room.sockets.forEach((ws, i) => sendTo(ws, roomFor(i)));
  if (room.host) {
    const message={...roomFor(-1),host:true};
    // Only the public board replay and numeric totals, after victory.
    const s=room.state;
    if(s?.phase==='over' && s.chronicle?.frames?.length){
      const {frames,stats,partial}=s.chronicle;
      message.report={vpTarget:s.vpTarget,chronicle:{frames,stats,partial}};
    }
    sendTo(room.host,message);
  }
}

function seat(ws, room, i, look) {
  if(look) room.players[i].look=wardrobe.clean(look);
  if (room.sockets[i] && room.sockets[i] !== ws) {
    sendTo(room.sockets[i], { t: 'kicked', msg: 'You opened this game in another tab.' });
    room.sockets[i].room = null;
  }
  room.sockets[i] = ws;
  ws.room = room.code; ws.seat = i;
  room.players.forEach((pl,seat)=>{if(pl.photo)sendTo(ws,{t:'portrait',seat,data:pl.photo});});
}

// Allocate in arrival order so later joins never displace a chosen colour.
function seatColors(room) {
  const free=E.COLORS.slice();
  return room.players.map(p=>{
    const i=free.indexOf(p.color);
    return free.splice(i<0?0:i,1)[0];
  });
}

// A vote applies only to the roster and settings the player saw.
function resetReady(room) {
  room.revision++;
  for (const p of room.players) delete p.ready;
}

function removeLobbySeat(room, i) {
  room.players.splice(i,1);
  room.sockets.splice(i,1);
  // Keep a human in the ordinary host seat when its owner leaves.
  if (!room.tv && room.players[0]?.bot) {
    const next = room.players.findIndex(p=>!p.bot);
    if (next>0) {
      room.players.unshift(room.players.splice(next,1)[0]);
      room.sockets.unshift(room.sockets.splice(next,1)[0]);
    }
  }
  room.sockets.forEach((socket,j)=>{ if (socket) socket.seat=j; });
  for (const socket of [...room.sockets, room.host]) {
    for (let j=i;j<=room.players.length;j++)
      sendTo(socket,{t:'portrait',seat:j,data:room.players[j]?.photo || ''});
  }
  resetReady(room);
}

function startGame(room) {
  for (const p of room.players) delete p.ready;
  room.state = E.createGame(room.players.map((p) => p.name), { mode:room.mode,map:room.map,friendlyRobber:room.friendlyRobber,diceMode:room.diceMode, first: room.games % room.players.length });
  seatColors(room).forEach((color,i)=>room.state.players[i].color=color);
  room.memory = {};
  room.talk=room.ping=null;
  room.games++;
}

const reactions={hurry:'⏳ Hurry up!',happy:'😄',cry:'😭',laugh:'😂',skull:'💀',eyes:'👀',fire:'🔥',deal:'🤝',rage:'😤',clown:'🤡',heart:'❤️',gg:'🏆'};
function handle(ws, m) {
  const room = ws.room ? rooms.get(ws.room) : null;
  // The phone door only joins and plays. A proxy in front enforces the same list; this keeps it
  // true when the game runs on its own.
  if (ws.guest && !GUEST_TYPES.has(m.t))
    return sendTo(ws, { t: 'error', msg: 'Phones can only join a TV game with its code.', fatal: m.t === 'create' });
  if (room && ['create','join'].includes(m.t)) return sendTo(ws,{t:'error',msg:'Already connected.'});
  switch (m.t) {
    case 'create': {
      const code = newCode();
      const token = crypto.randomBytes(12).toString('hex');
      const tv = m.tv === true;
      const r = {
        code, revision:0, ...roomOptions(m),
        players:tv?[]:[{name:clean(m.name)||'Player 1',token}],
        sockets:[],state:null,chat:[],games:0,touched:Date.now(),active:Date.now(),
        ...(tv && { tv: true, hostToken: token, host: null, guestRematch: false }),
      };
      rooms.set(code, r);
      if (tv) hostSeat(ws, r); else seat(ws, r, 0, m.look);
      sendTo(ws, { t: 'joined', code, token, you: tv ? -1 : 0, ...(tv && { tv: true }) });
      return broadcast(r);
    }
    case 'join': {
      const code = clean(m.code, 8).toUpperCase();
      const r = rooms.get(code);
      // m.tv: join only if this is a TV room. The phone door always asks for that.
      const tvOnly = ws.guest || m.tv === true;
      if (!r || (tvOnly && !r.tv) || (m.host && !r.tv)) return sendTo(ws, { t: 'error', msg: `No ${tvOnly ? 'TV ' : ''}game with code ${code}. It may have expired.`, fatal: true });
      const tag = r.tv ? { tv: true } : {};
      if (r.tv && m.host === true && !tvOnly && typeof m.token === 'string' && m.token === r.hostToken) {
        hostSeat(ws, r);
        sendTo(ws, { t: 'joined', code, token: m.token, you: -1, ...tag });
        return broadcast(r);
      }
      const existing = r.players.findIndex((p) => m.token && p.token === m.token);
      if (existing >= 0) {
        // Back in the seat: a stand-in bot hands over at once, mid-turn included.
        delete r.players[existing].standIn;
        seat(ws, r, existing, m.look);
        sendTo(ws, { t: 'joined', code, token: m.token, you: existing, ...tag });
        return broadcast(r);
      }
      if (m.host || m.rejoinOnly) return sendTo(ws, { t: 'error', msg: 'Could not rejoin that game.', fatal: true });
      const token = crypto.randomBytes(12).toString('hex');
      if (r.state) {
        if (!r.tv) return sendTo(ws,{t:"error",msg:"That game has already started.",fatal:true});
        // A TV game in progress: only a seat the host opened can be taken.
        const open = r.players.findIndex((p) => p.open);
        if (open < 0) return sendTo(ws, { t: 'error', msg: 'That game has already started.', fatal: true });
        const name = clean(m.name) || 'Player '+(open+1);
        r.players[open] = { name, token };
        r.state.players[open].name = name;
        seat(ws, r, open, m.look);
        for (const socket of [...r.sockets, r.host]) sendTo(socket, { t: 'portrait', seat: open, data: '' });
        sendTo(ws, { t: 'joined', code, token, you: open, ...tag });
        return broadcast(r);
      }
      if (r.players.length >= r.capacity) return sendTo(ws, { t: 'error', msg: 'That table is full.', fatal: true });
      const index=r.players.length;
      const name = clean(m.name) || 'Player '+(index+1);
      for (const p of r.players) {
        if (p.bot && p.name.toLowerCase()===name.toLowerCase()) p.name=botName(r.players);
      }
      r.players.push({ name, token, color:E.COLORS.includes(m.color)?m.color:null });
      seat(ws, r, index, m.look);
      sendTo(ws, { t: 'joined', code, token, you: index, ...tag });
      resetReady(r);
      return broadcast(r);
    }
    case 'leaveLobby': {
      if (!room || room.state || !seated(room, ws)) return;
      ws.room = null;
      removeLobbySeat(room, ws.seat);
      if (!room.tv && !room.players.some(p=>!p.bot)) return closeRoom(room);
      return broadcast(room);
    }
    case 'ready': {
      if (!room || room.state || !seated(room, ws) || typeof m.ready !== 'boolean' ||
          m.revision !== room.revision || room.players[ws.seat].bot) return;
      room.players[ws.seat].ready = m.ready;
      if (room.players.length >= 2 && room.players.every(p=>p.bot || p.ready===true)) startGame(room);
      return broadcast(room);
    }
    // TV host: change the options before the game starts, or whether phones may start a rematch.
    case 'tvConfig': {
      if (!room?.tv || !isHost(room, ws)) return;
      const replay = typeof m.guestRematch === 'boolean' ? m.guestRematch : room.guestRematch;
      if (!room.state && m.options && typeof m.options === 'object') {
        const options = roomOptions(m.options);
        if (options.capacity < room.players.length)
          return sendTo(ws, { t: 'error', msg: `That setup seats ${options.capacity}. Remove a player first.` });
        if (Object.keys(options).some(k=>options[k]!==room[k])) resetReady(room);
        Object.assign(room, options);
      }
      if (!room.state && replay!==room.guestRematch) resetReady(room);
      room.guestRematch = replay;
      return broadcast(room);
    }
    // TV host: take a seat away. Before the game the seat is removed. During a game a bot takes
    // over (m.bot is its difficulty), or the seat opens for the next phone that joins by code.
    case 'kick': {
      if (!room?.tv || !isHost(room, ws) || !Number.isInteger(m.seat) || !room.players[m.seat]) return;
      const old = room.players[m.seat];
      unseat(room, m.seat, 'The host removed you from this game.');
      if (!room.state) {
        removeLobbySeat(room, m.seat);
      } else {
        if (typeof m.bot === 'string' && Object.hasOwn(difficulty,m.bot)) {
          const all = Object.keys(personalities);
          room.players[m.seat] = { name: old.name, bot: { personality: all[crypto.randomInt(all.length)], difficulty: m.bot } };
        } else room.players[m.seat] = { name: old.name, token: crypto.randomBytes(12).toString('hex'), open: true };
        for (const socket of [...room.sockets, room.host]) sendTo(socket, { t: 'portrait', seat: m.seat, data: '' });
      }
      return broadcast(room);
    }
    // The host lets a bot play for a disconnected player (m.on) or gives the seat back to wait
    // for them (!m.on). The seat keeps its token, so the player takes over when they rejoin.
    case 'standIn': {
      if (!room?.state || !isHost(room, ws) || !Number.isInteger(m.seat)) return;
      const p = room.players[m.seat];
      if (!p || p.bot || p.open) return;
      if (m.on === true) {
        if (room.sockets[m.seat] || p.standIn || room.state.phase === 'over') return;
        p.standIn = { personality: 'builder', difficulty: 'normal' };
        room.chat.push({ seq: room.state.seq, from: '', msg: `A bot is playing for ${p.name} until they return.` });
      } else if (m.on === false) {
        if (!p.standIn) return;
        delete p.standIn;
        room.chat.push({ seq: room.state.seq, from: '', msg: `The host returned ${p.name}'s seat. The game waits for them.` });
      } else return;
      if (room.chat.length > 100) room.chat.shift();
      return broadcast(room);
    }
    // A phone tells the TV which spots it is choosing between, so the big board can light them.
    case 'tvPick': {
      if (!room?.tv || !room.state || !seated(room, ws) || !room.host || E.actor(room.state)!==ws.seat || m.seq!==room.state.seq) return;
      const now = Date.now();
      if (now - (ws.pickFrom || 0) > 1000) { ws.pickFrom = now; ws.picks = 0; }
      if (++ws.picks > 20) return;
      const B = room.state.board, out = { t: 'tvPick', seat: ws.seat, seq: room.state.seq, kind: PICK_KINDS.has(m.kind) ? m.kind : '' };
      for (const [key, limit] of [['v', B.vertices.length], ['e', B.edges.length], ['h', B.hexes.length]]) {
        const list = Array.isArray(m[key]) ? m[key].slice(0, 200) : [];
        out[key] = [...new Set(list.filter((n) => Number.isInteger(n) && n >= 0 && n < limit))];
      }
      if(Array.isArray(m.ships)){
        const ships=new Set(m.ships.slice(0,200));
        out.ships=out.e.filter(e=>ships.has(e));
      }
      return sendTo(room.host, out);
    }
    case 'addBot':
    case 'removeBot':
    case 'startBots': {
      if (!room || room.state || !isHost(room, ws)) return;
      if (m.t === 'addBot') {
        if (room.players.length >= room.capacity || typeof m.difficulty !== 'string' ||
            !Object.hasOwn(difficulty,m.difficulty)) return;
        const all = Object.keys(personalities);
        const unused = all.filter(key => !room.players.some(p => p.bot?.personality === key));
        const pool = unused.length ? unused : all;
        const personality = pool[crypto.randomInt(pool.length)];
        const name = botName(room.players);
        room.players.push({name,bot:{personality,difficulty:m.difficulty}});
        resetReady(room);
      } else if (m.t === 'removeBot') {
        if (!Number.isInteger(m.seat) || !room.players[m.seat]?.bot) return;
        removeLobbySeat(room, m.seat);
      } else {
        if (!room.tv || room.players.length < 2 || !room.players.every(p=>p.bot)) return;
        startGame(room);
      }
      return broadcast(room);
    }
    case 'portrait': {
      if(!room || room.sockets[ws.seat]!==ws) return;
      const data=m.data;
      if(typeof data!=='string'||data.length>12000||(data&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(data)))return;
      room.players[ws.seat].photo=data;
      dirty=true;
      for(const socket of [...room.sockets, room.host])sendTo(socket,{t:'portrait',seat:ws.seat,data});
      return;
    }
    case 'emote': {
      if(!room?.state||room.sockets[ws.seat]!==ws||!Object.hasOwn(reactions,m.key)||typeof m.key!=='string')return;
      if(!ws.takeEmote())return;
      for(const socket of [...room.sockets, room.host])sendTo(socket,{t:'emote',seat:ws.seat,key:m.key});
      return;
    }
    case 'act': {
      if (!room || !room.state) return sendTo(ws, { t: 'error', msg: 'Game has not started yet.' });
      if (!seated(room, ws)) return;
      const previous=room.state.trade;
      const res = E.act(room.state, ws.seat, m.action || {});
      if (!res.ok) return sendTo(ws, { t: 'error', msg: res.error });
      return broadcast(room,m.action.type,{actor:ws.seat,previous,accepted:m.action.accept});
    }
    case 'rematch': {
      if (!room || !room.state || room.state.phase !== 'over') return;
      const host = room.tv && isHost(room, ws);
      if (!host && !seated(room, ws)) return;
      if (room.tv && !host && !room.guestRematch) return sendTo(ws, { t: 'error', msg: 'Only the host can start a rematch.' });
      startGame(room);
      room.chat=[]; room.chat.push({ seq:0, from: '', msg: `${host ? 'The host' : room.players[ws.seat].name} started a rematch.` });
      return broadcast(room);
    }
    case 'chat': {
      if (!room || !seated(room, ws)) return;
      const msg = clean(m.msg, 200);
      if (!msg) return;
      if (/\bbots?\b/i.test(msg)) room.ping=Date.now();
      return broadcast(room,null,{message:{seat:ws.seat,msg}});
    }
    case 'ping': return sendTo(ws, { t: 'pong' });
    // The idle warning's Stay button: any person in the room, a seat or the TV host.
    case 'stay': {
      if (!room || !(seated(room, ws) || (room.tv && isHost(room, ws)))) return;
      idleRooms.stay(room, Date.now());
      dirty = true;
      return;
    }
  }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
// The phone door's websocket is the same endpoint, marked as a guest connection.
server.prependListener('upgrade', (req) => {
  if (req.url.split('?')[0] === '/play/ws') { req.url = '/ws'; req.guestDoor = true; }
});
wss.on('connection', (ws, req) => {
  ws.guest = !!req.guestDoor;
  ws.isAlive = true;
  ws.takeEmote = createEmoteLimit();
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    // A person did something in their room: it stays open (see shared/idle.js).
    const touch = (room) => { if (room && idleRooms.humanActivity(m)) { room.active = Date.now(); dirty = true; } };
    // Lift a showing idle warning before the move is handled, so the all-clear reaches every
    // screen ahead of the (slower to draw) new table.
    const before = ws.room && rooms.get(ws.room);
    touch(before);
    const lifted = before && idleRooms.check(before);
    if (lifted) tellRoom(before, lifted);
    try { handle(ws, m); } catch (e) { console.error(e); sendTo(ws, { t: 'error', msg: 'Server error' }); }
    // A join only has its room now.
    const r = ws.room && rooms.get(ws.room);
    if (r !== before) touch(r);
    if (r) {
      const changed = idleRooms.check(r);
      if (changed) tellRoom(r, changed);
      // A screen coming back (reload, rejoin) learns whether the countdown is showing.
      else if (m.t === 'join') sendTo(ws, idleRooms.warning(r));
    }
  });
  ws.on('close', () => {
    const r = ws.room && rooms.get(ws.room);
    if (r && r.sockets[ws.seat] === ws) { r.sockets[ws.seat] = null; broadcast(r); }
    else if (r && r.host === ws) r.host = null;
  });
});

// keep connections alive through proxies, drop dead ones
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false; ws.ping();
  });
}, 25000);

// Close any room, TV or not, started or still in the lobby, where no person has done anything
// for HEXLANDS_IDLE_MS (an hour), even with bots playing and screens still connected. Its code
// is free again and the save is written at once, so a restart cannot bring it back.
// HEXLANDS_IDLE_WARN_MS (10 minutes) before that, every screen gets the countdown with its Stay
// button; a stay moves the close to HEXLANDS_IDLE_STAY_MS (30 minutes) later. Checked every
// second so the warning and the close land on time.
function tellRoom(room, msg) { for (const socket of [...room.sockets, room.host]) sendTo(socket, msg); }
setInterval(() => {
  const now = Date.now();
  const closed = idleRooms.sweep(rooms, (r) => closeRoom(r, idleRooms.idleMessage()), now);
  for (const r of rooms.values()) { const msg = idleRooms.check(r, now); if (msg) tellRoom(r, msg); }
  if (!closed.length) return;
  console.log(`closed idle room(s) ${closed.join(', ')}`);
  try { saveRooms(); } catch (e) { console.error(`could not save rooms: ${e.message}`); }
}, Math.min(1000, idleRooms.IDLE_MS / 2)).unref();

// ---------- persistence ----------
// Rooms are written to disk (without sockets) every 15 s while anything changed and on
// SIGTERM/SIGINT, and read back at startup, so a restart keeps games in progress: clients
// rejoin on their own with the token they keep in localStorage. Each room keeps its last
// person-made activity (room.active), so the idle clock carries on across a restart.
const ROOMS_FILE = path.resolve(process.env.HEXLANDS_ROOMS_FILE || path.join(__dirname, 'data', 'rooms.json'));
let dirty = false;

function roomRecord(r) {
  const { code, capacity, mode, map, friendlyRobber, timedOffers, diceMode, players, state, chat, games, touched, active, stayed } = r;
  return { code, revision:r.revision, capacity, mode, map, friendlyRobber, timedOffers, diceMode, players, state, chat, games, touched, active, stayed, memory:r.memory,
    ...(r.tv && { tv: true, hostToken: r.hostToken, guestRematch: !!r.guestRematch }) };
}
function saveRooms() {
  const data = JSON.stringify({ version: 1, saved: Date.now(), rooms: [...rooms.values()].map(roomRecord) });
  fs.mkdirSync(path.dirname(ROOMS_FILE), { recursive: true });
  const tmp = `${ROOMS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, ROOMS_FILE);
  dirty = false;
}
// A room saved by any earlier version: fill in what newer code expects.
function restoreRoom(r, savedAt) {
  const tv = r?.tv === true && typeof r.hostToken === 'string' && !!r.hostToken;
  if (!r || typeof r.code !== 'string' || !Array.isArray(r.players) || (!r.players.length && !tv)) return null;
  if (!r.players.every((p) => p && (p.bot ? ['classic','sea','cities'].includes(r.mode) && validBot(p.bot) && !p.token : typeof p.token === 'string'))) return null;
  // A stand-in bot keeps playing after a restart; one this version cannot read is dropped and
  // the seat waits for its player as usual.
  for (const p of r.players) if (p.standIn !== undefined && (p.bot || !r.state || !validBot(p.standIn))) delete p.standIn;
  const duel=r.mode==='classic' && r.map==='duel';
  const capacity = duel ? 2 : [2, 3, 4].includes(r.capacity) ? r.capacity : Math.max(2, r.players.length);
  return {
    code: r.code, revision:r.revision ?? 0, capacity,
    mode: ['cities', 'sea'].includes(r.mode) ? r.mode : 'classic',
    timedOffers: r.timedOffers!==false,
    friendlyRobber: !duel && r.friendlyRobber===true,
    map: duel ? 'duel' : Object.hasOwn(E.maps, r.map) ? r.map : 'horizon',
    diceMode: r.diceMode === 'stack' ? 'stack' : 'random',
    players: r.players.map((p, i) => ({ ...p, name: clean(p.name) || 'Player ' + (i + 1) })),
    sockets: [],
    state: r.state ? E.upgrade(r.state) : null,
    memory: r.memory ?? {},
    chat: Array.isArray(r.chat) ? r.chat : [],
    games: Number.isInteger(r.games) ? r.games : (r.state ? 1 : 0),
    touched: Number(r.touched) || Date.now(),
    active: idleRooms.savedActive(r, savedAt),
    // The close time a Stay set survives the restart too (see shared/idle.js).
    stayed: idleRooms.savedStay(r),
    ...(tv && { tv: true, hostToken: r.hostToken, host: null, guestRematch: r.guestRematch === true }),
  };
}
function loadRooms() {
  let data;
  try { data = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') console.error(`could not read ${ROOMS_FILE}: ${e.message}`);
    return;
  }
  const now = Date.now();
  for (const saved of Array.isArray(data?.rooms) ? data.rooms : []) {
    try {
      const r = restoreRoom(saved, data.saved);
      // A room that went idle while the server was down is not brought back.
      if (r && !idleRooms.idle(r, now) && !rooms.has(r.code)) rooms.set(r.code, r);
    } catch (e) { console.error(`skipped saved room ${saved?.code}: ${e.message}`); }
  }
  console.log(`restored ${rooms.size} room(s) from ${ROOMS_FILE}`);
}
loadRooms();
rooms.forEach(room=>schedule(room));
setInterval(() => {
  if (!dirty) return;
  try { saveRooms(); } catch (e) { console.error(`could not save rooms: ${e.message}`); }
}, 15 * 1000).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  try { saveRooms(); console.log(`saved ${rooms.size} room(s) to ${ROOMS_FILE}`); }
  catch (e) { console.error(`could not save rooms: ${e.message}`); }
  process.exit(0);
});

server.listen(PORT, () => console.log(`Hexlands running on http://localhost:${PORT}`));
