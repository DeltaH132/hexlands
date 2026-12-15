// Hexlands server: serves the web client and runs 2–4 player online rooms over WebSockets.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const E = require('./shared/engine.js');

const {scheduler} = require('./shared/ai/scheduler');
const {botName} = require('./shared/ai/names');
const {personalities,difficulty} = require('./shared/ai/directives');
function validBot(bot) {
  return typeof bot?.personality === 'string' && Object.hasOwn(personalities,bot.personality) &&
    typeof bot.difficulty === 'string' && Object.hasOwn(difficulty,bot.difficulty);
}

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.json': 'application/json',
};

function sendFile(res, fp) {
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { url = '/'; }
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (url === '/engine.js') return sendFile(res, path.join(__dirname, 'shared', 'engine.js'));
  if (url === '/board3d/three.js') return sendFile(res, path.join(__dirname, 'node_modules/three/build/three.module.min.js'));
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
  room.sockets.forEach((ws, i) => {
    sendTo(ws, {
      t: 'room', capacity:room.capacity, mode:room.mode,map:room.map,friendlyRobber:room.friendlyRobber,diceMode:room.diceMode, code: room.code, you: i,
      players: room.players.map((p, j) => ({ name: p.name, online: !!room.sockets[j], bot: p.bot })),
      view: room.state ? E.view(room.state, i) : null,
      chat: room.chat.slice(-40), speech, offerMs:room.expiry ? Math.max(0,room.expiry.until-Date.now()) : undefined,
    });
  });
}

function seat(ws, room, i) {
  if (room.sockets[i] && room.sockets[i] !== ws) {
    sendTo(room.sockets[i], { t: 'kicked', msg: 'You opened this game in another tab.' });
    room.sockets[i].room = null;
  }
  room.sockets[i] = ws;
  ws.room = room.code; ws.seat = i;
  room.players.forEach((pl,seat)=>{if(pl.photo)sendTo(ws,{t:'portrait',seat,data:pl.photo});});
}

function startGame(room) {
  room.state = E.createGame(room.players.map((p) => p.name), { mode:room.mode,map:room.map,friendlyRobber:room.friendlyRobber,diceMode:room.diceMode, first: room.games % room.capacity });
  room.memory = {};
  room.talk=room.ping=null;
  room.games++;
}

const reactions={hurry:'⏳ Hurry up!',happy:'😄',cry:'😭',laugh:'😂',skull:'💀',eyes:'👀',fire:'🔥',deal:'🤝',rage:'😤',clown:'🤡',heart:'❤️',gg:'🏆'};
function handle(ws, m) {
  const room = ws.room ? rooms.get(ws.room) : null;
  switch (m.t) {
    case 'create': {
      const code = newCode();
      const token = crypto.randomBytes(12).toString('hex');
      const mode=['cities','sea'].includes(m.mode)?m.mode:'classic';
      const duel=mode==='classic' && m.map==='duel';
      const friendlyRobber=typeof m.friendlyRobber==='boolean'?m.friendlyRobber:duel;
      const r = {
        code, mode, friendlyRobber,
        capacity:!duel && [3,4].includes(m.capacity)?m.capacity:2,
        map:duel?'duel':Object.hasOwn(E.maps,m.map)?m.map:'horizon',
        diceMode:m.diceMode==='stack'?'stack':'random',
        players:[{name:clean(m.name)||'Player 1',token}],
        sockets:[],state:null,chat:[],games:0,touched:Date.now()
      };
      rooms.set(code, r);
      seat(ws, r, 0);
      sendTo(ws, { t: 'joined', code, token, you: 0 });
      return broadcast(r);
    }
    case 'join': {
      const code = clean(m.code, 8).toUpperCase();
      const r = rooms.get(code);
      if (!r) return sendTo(ws, { t: 'error', msg: `No game with code ${code}. It may have expired.`, fatal: true });
      const existing = r.players.findIndex((p) => m.token && p.token === m.token);
      if (existing >= 0) {
        seat(ws, r, existing);
        sendTo(ws, { t: 'joined', code, token: m.token, you: existing });
        return broadcast(r);
      }
      if (m.rejoinOnly) return sendTo(ws, { t: 'error', msg: 'Could not rejoin that game.', fatal: true });
      if (r.players.length >= r.capacity) return sendTo(ws, { t: 'error', msg: 'That table is full.', fatal: true });
      const token = crypto.randomBytes(12).toString('hex');
      const index=r.players.length;
      const name = clean(m.name) || 'Player '+(index+1);
      for (const p of r.players) {
        if (p.bot && p.name.toLowerCase()===name.toLowerCase()) p.name=botName(r.players);
      }
      r.players.push({ name, token });
      seat(ws, r, index);
      sendTo(ws, { t: 'joined', code, token, you: index });
      if(r.players.length===r.capacity && !r.players.some(p=>p.bot)) startGame(r);
      return broadcast(r);
    }
    case 'addBot':
    case 'removeBot':
    case 'startBots': {
      if (!room || room.state || room.sockets[0] !== ws) return;
      if (m.t === 'addBot') {
        if (room.players.length >= room.capacity || typeof m.difficulty !== 'string' ||
            !Object.hasOwn(difficulty,m.difficulty)) return;
        const all = Object.keys(personalities);
        const unused = all.filter(key => !room.players.some(p => p.bot?.personality === key));
        const pool = unused.length ? unused : all;
        const personality = pool[crypto.randomInt(pool.length)];
        const name = botName(room.players);
        room.players.push({name,bot:{personality,difficulty:m.difficulty}});
      } else if (m.t === 'removeBot') {
        if (!Number.isInteger(m.seat) || !room.players[m.seat]?.bot) return;
        room.players.splice(m.seat,1);
        room.sockets.splice(m.seat,1);
        room.sockets.forEach((socket,i)=>{ if (socket) socket.seat=i; });
        for (const socket of room.sockets) {
          for (let i=m.seat;i<=room.players.length;i++)
            sendTo(socket,{t:'portrait',seat:i,data:room.players[i]?.photo || ''});
        }
      } else {
        if (room.players.length !== room.capacity || !room.players.some(p=>p.bot)) return;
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
      for(const socket of room.sockets)sendTo(socket,{t:'portrait',seat:ws.seat,data});
      return;
    }
    case 'emote': {
      if(!room?.state||room.sockets[ws.seat]!==ws||!Object.hasOwn(reactions,m.key)||typeof m.key!=='string')return;
      if(Date.now()-(ws.lastEmote||0)<1200)return;
      ws.lastEmote=Date.now();
      for(const socket of room.sockets)sendTo(socket,{t:'emote',seat:ws.seat,key:m.key});
      return;
    }
    case 'act': {
      if (!room || !room.state) return sendTo(ws, { t: 'error', msg: 'Game has not started yet.' });
      const previous=room.state.trade;
      const res = E.act(room.state, ws.seat, m.action || {});
      if (!res.ok) return sendTo(ws, { t: 'error', msg: res.error });
      return broadcast(room,m.action.type,{actor:ws.seat,previous,accepted:m.action.accept});
    }
    case 'rematch': {
      if (!room || !room.state || room.state.phase !== 'over') return;
      startGame(room);
      room.chat=[]; room.chat.push({ seq:0, from: '', msg: `${room.players[ws.seat].name} started a rematch.` });
      return broadcast(room);
    }
    case 'chat': {
      if (!room) return;
      const msg = clean(m.msg, 200);
      if (!msg) return;
      if (/\bbots?\b/i.test(msg)) room.ping=Date.now();
      return broadcast(room,null,{message:{seat:ws.seat,msg}});
    }
    case 'ping': return sendTo(ws, { t: 'pong' });
  }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    try { handle(ws, m); } catch (e) { console.error(e); sendTo(ws, { t: 'error', msg: 'Server error' }); }
  });
  ws.on('close', () => {
    const r = ws.room && rooms.get(ws.room);
    if (r && r.sockets[ws.seat] === ws) { r.sockets[ws.seat] = null; broadcast(r); }
  });
});

// keep connections alive through proxies, drop dead ones
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false; ws.ping();
  });
}, 25000);

// forget rooms idle for 12 hours
setInterval(() => {
  const cutoff = Date.now() - 12 * 3600 * 1000;
  for (const [code, r] of rooms) if (r.touched < cutoff && r.sockets.every((s) => !s)) rooms.delete(code);
}, 10 * 60 * 1000);

// ---------- persistence ----------
// Rooms are written to disk (without sockets) every 15 s while anything changed and on
// SIGTERM/SIGINT, and read back at startup, so a restart keeps games in progress: clients
// rejoin on their own with the token they keep in localStorage.
const ROOMS_FILE = path.resolve(process.env.HEXLANDS_ROOMS_FILE || path.join(__dirname, 'data', 'rooms.json'));
const RESTORE_MAX_IDLE = 24 * 3600 * 1000;
let dirty = false;

function roomRecord(r) {
  const { code, capacity, mode, map, friendlyRobber, diceMode, players, state, chat, games, touched } = r;
  return { code, capacity, mode, map, friendlyRobber, diceMode, players, state, chat, games, touched, memory:r.memory };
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
function restoreRoom(r) {
  if (!r || typeof r.code !== 'string' || !Array.isArray(r.players) || !r.players.length) return null;
  if (!r.players.every((p) => p && (p.bot ? ['classic','sea','cities'].includes(r.mode) && validBot(p.bot) && !p.token : typeof p.token === 'string'))) return null;
  const duel=r.mode==='classic' && r.map==='duel';
  const capacity = duel ? 2 : [2, 3, 4].includes(r.capacity) ? r.capacity : Math.max(2, r.players.length);
  return {
    code: r.code, capacity,
    mode: ['cities', 'sea'].includes(r.mode) ? r.mode : 'classic',
    friendlyRobber: r.friendlyRobber===true,
    map: duel ? 'duel' : Object.hasOwn(E.maps, r.map) ? r.map : 'horizon',
    diceMode: r.diceMode === 'stack' ? 'stack' : 'random',
    players: r.players.map((p, i) => ({ ...p, name: clean(p.name) || 'Player ' + (i + 1) })),
    sockets: [],
    state: r.state ? E.upgrade(r.state) : null,
    memory: r.memory ?? {},
    chat: Array.isArray(r.chat) ? r.chat : [],
    games: Number.isInteger(r.games) ? r.games : (r.state ? 1 : 0),
    touched: Number(r.touched) || Date.now(),
  };
}
function loadRooms() {
  let data;
  try { data = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') console.error(`could not read ${ROOMS_FILE}: ${e.message}`);
    return;
  }
  const cutoff = Date.now() - RESTORE_MAX_IDLE;
  for (const saved of Array.isArray(data?.rooms) ? data.rooms : []) {
    try {
      const r = restoreRoom(saved);
      if (r && r.touched >= cutoff && !rooms.has(r.code)) rooms.set(r.code, r);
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
