// Rooms survive a server restart: saved on SIGTERM, restored at startup, rejoined by token.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../shared/engine');

const {names} = require('../shared/ai/names');
const SERVER = path.join(__dirname, '..', 'server.js');
let nextPort = 31700 + Math.floor(Math.random() * 500);

function startServer(file, env = {}) {
  const port = nextPort++;
  const proc = spawn(process.execPath, [SERVER], {
    env: { ...process.env, HEXLANDS_TEST_NO_SHUFFLE:'1', ...env, PORT: String(port), HEXLANDS_ROOMS_FILE: file },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  const ready = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('server did not start: ' + out)), 5000);
    proc.stdout.on('data', () => { if (out.includes('running on')) { clearTimeout(t); resolve(); } });
    proc.on('exit', (c) => reject(new Error(`server exited ${c}: ${out}`)));
  });
  const stop = () => new Promise((resolve) => { proc.on('exit', resolve); proc.kill('SIGTERM'); });
  return { port, proc, ready, stop, log: () => out };
}

// A websocket client that remembers every message and can wait for one.
function client(port, path = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  const msgs = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    msgs.push(m);
    for (const w of waiters.slice()) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  const open = new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return {
    ws, msgs, open,
    send: (m) => ws.send(JSON.stringify(m)),
    wait: (pred) => new Promise((resolve, reject) => {
      const hit = msgs.find(pred);
      if (hit) return resolve(hit);
      const w = { pred, resolve };
      waiters.push(w);
      setTimeout(() => reject(new Error('timed out; got ' + JSON.stringify(msgs.map((m) => m.t)))), 4000);
    }),
    close: () => ws.close(),
  };
}

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-rooms-')), 'data', 'rooms.json');

test('rooms are saved on SIGTERM and restored with tokens, board, hands, turn and phase', async () => {
  const file = tmpFile();
  const a = startServer(file,{HEXLANDS_TEST_NO_SHUFFLE:'0'});
  await a.ready;
  const p0 = client(a.port); await p0.open;
  p0.send({ t: 'create', name: 'Ann', color:E.GRAND_COLORS[2], capacity: 2 });
  const j0 = await p0.wait((m) => m.t === 'joined');
  const p1 = client(a.port); await p1.open;
  p1.send({ t: 'join', code: j0.code, name: 'Bo', color:E.GRAND_COLORS[2] });
  const j1 = await p1.wait((m) => m.t === 'joined');
  const lobby = await p0.wait(m=>m.players?.length===2);
  for (const c of [p0,p1]) c.send({t:'ready',ready:true,revision:1});
  // first setup move so the state has something on the board
  const started = await p0.wait((m) => m.t === 'room' && m.view);
  const order=E.turnOrder(started.view);
  assert.deepEqual(order.slice().sort(),[0,1]);
  assert.ok(started.view.log.includes('Turn order: '+order.map(i=>started.players[i].name).join(', ')));
  const colors=lobby.players.map(p=>p.color);
  assert.deepEqual(started.view.players.map(p=>p.color),colors);
  assert.equal(colors[0],E.GRAND_COLORS[2]);
  assert.notEqual(colors[1],colors[0]);
  const seat = started.view.current;
  const mover = seat === 0 ? p0 : p1;
  const v = E.legalSettlements(started.view, seat, true)[0];
  mover.send({ t: 'act', action: { type: 'setupSettlement', v } });
  const after = await mover.wait((m) => m.t === 'room' && m.view && m.view.buildings[v]);
  p0.send({ t: 'chat', msg: 'hello' });
  await p0.wait((m) => m.t === 'room' && m.chat.some((c) => c.msg === 'hello'));
  const lastP1 = p1.msgs.filter((m) => m.t === 'room' && m.view).pop();
  p0.close(); p1.close();
  await a.stop();
  assert.match(a.log(), /saved 1 room/);

  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.rooms.length, 1);
  assert.equal(saved.rooms[0].code, j0.code);
  assert.equal(saved.rooms[0].sockets, undefined);
  assert.deepEqual(saved.rooms[0].players.map((p) => p.token), [j0.token, j1.token]);
  assert.equal(fs.readdirSync(path.dirname(file)).filter((f) => f.endsWith('.tmp')).length, 0);

  const b = startServer(file);
  await b.ready;
  assert.match(b.log(), /restored 1 room/);
  const r1 = client(b.port); await r1.open;
  r1.send({ t: 'join', code: j0.code, token: j1.token, rejoinOnly: true });
  const back = await r1.wait((m) => m.t === 'joined');
  assert.equal(back.you, 1);
  const room = await r1.wait((m) => m.t === 'room' && m.view);
  assert.equal(room.code, j0.code);
  assert.deepEqual(room.players.map((p) => p.name), ['Ann', 'Bo']);
  assert.deepEqual(E.turnOrder(room.view),order);
  assert.equal(room.view.me,1);
  assert.deepEqual(room.view.players.map(p=>p.color),colors);
  assert.deepEqual(room.view.board, after.view.board);
  assert.deepEqual(room.view.buildings, after.view.buildings);
  assert.equal(room.view.current, after.view.current);
  assert.equal(room.view.phase, after.view.phase);
  assert.equal(room.view.turnNo, after.view.turnNo);
  assert.deepEqual(room.view.players.map((p) => p.res), lastP1.view.players.map((p) => p.res));
  assert.deepEqual(room.view.players[1].dev, lastP1.view.players[1].dev);
  assert.ok(room.chat.some((c) => c.msg === 'hello'));
  // the restored game keeps going: the same player places their road
  const r0 = client(b.port); await r0.open;
  r0.send({ t: 'join', code: j0.code, token: j0.token, rejoinOnly: true });
  await r0.wait((m) => m.t === 'joined' && m.you === 0);
  const moverAgain = seat === 0 ? r0 : r1;
  const e = room.view.board.vertices[v].edges.find((x) => room.view.roads[x] === undefined);
  moverAgain.send({ t: 'act', action: { type: 'setupRoad', e } });
  await moverAgain.wait((m) => m.t === 'room' && m.view && m.view.roads[e] === seat);
  // an unknown token still cannot rejoin
  const x = client(b.port); await x.open;
  x.send({ t: 'join', code: j0.code, token: 'nope', rejoinOnly: true });
  assert.equal((await x.wait((m) => m.t === 'error')).fatal, true);
  r0.close(); r1.close(); x.close();
  await b.stop();
});

test('startup drops rooms that went idle and skips broken entries', async () => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const state = E.createGame(['A', 'B']);
  delete state.friendlyRobber;
  const room = (code, touched) => ({ code, capacity: 2, mode: 'classic', diceMode: 'random', players: [{ name: 'A', token: 't' + code }, { name: 'B', token: 'u' + code }], state, chat: [], games: 1, touched });
  fs.writeFileSync(file, JSON.stringify({ version: 1, rooms: [room('NEWR', Date.now() - 1800e3), room('OLDR', Date.now() - 25 * 3600e3), { code: 'BAD1' }] }));
  const s = startServer(file);
  await s.ready;
  assert.match(s.log(), /restored 1 room/);
  const c = client(s.port); await c.open;
  c.send({ t: 'join', code: 'OLDR', token: 'tOLDR', rejoinOnly: true });
  assert.match((await c.wait((m) => m.t === 'error')).msg, /No game/);
  c.send({ t: 'join', code: 'NEWR', token: 'uNEWR', rejoinOnly: true });
  assert.equal((await c.wait((m) => m.t === 'joined')).you, 1);
  const restored=await c.wait(m=>m.t==='room');
  assert.equal(restored.friendlyRobber,false);
  assert.equal(restored.view.friendlyRobber,false);
  c.close();
  await s.stop();
});

test('a missing or corrupt rooms file starts an empty server', async () => {
  const file = tmpFile();
  const s = startServer(file);
  await s.ready;
  await s.stop();
  fs.writeFileSync(file, '{not json');
  const t = startServer(file);
  await t.ready;
  assert.match(t.log(), /could not read/);
  await t.stop();
});

test('engine.upgrade fills in dice stats for state saved before they existed', () => {
  const s = E.createGame(['A', 'B']);
  s.stats = { rolls: 9, totals: [0, 1, 1, 1, 2, 2, 1, 1, 0, 0, 0], draws: 0, resets: 0, lastReset: null };
  const old = JSON.parse(JSON.stringify(s));
  E.upgrade(old);
  assert.equal(old.stats.sevens, 2);
  assert.equal(old.stats.sinceSeven, null);
  const fresh = JSON.parse(JSON.stringify(E.createGame(['A', 'B'])));
  delete fresh.stats.sevens; delete fresh.stats.sinceSeven;
  E.upgrade(fresh);
  assert.equal(fresh.stats.sevens, 0);
  assert.equal(fresh.stats.sinceSeven, 0);
  const v = E.view(old, 0);
  assert.equal(v.stats.sevens, 2);
});

test('a JSON round trip mid-game keeps the game playable in every mode', () => {
  for (const mode of ['classic', 'sea', 'cities']) for (const diceMode of ['random', 'stack']) {
    let s = E.createGame(['A', 'B', 'C'], { mode, diceMode });
    for (let i = 0; i < 6; i++) {
      const p = E.actor(s);
      assert.ok(E.act(s, p, { type: 'setupSettlement', v: E.legalSettlements(s, p, true)[0] }).ok);
      assert.ok(E.act(s, p, { type: 'setupRoad', e: E.legalRoads(s, p)[0] }).ok);
    }
    s = E.upgrade(JSON.parse(JSON.stringify(s)));
    assert.equal(s.phase, 'main', mode);
    const p = E.actor(s);
    const r = E.act(s, p, { type: 'roll' });
    assert.ok(r.ok, mode + ' ' + diceMode + ' ' + r.error);
    assert.ok(E.view(s, 1));
  }
});

for(const key of ['classic','duel','cities','chase']) test(key+' bots have no rejoin token and resume pending setup after a restart', async t => {
  const file = tmpFile();
  let server = startServer(file);
  t.after(async () => {
    if (server.proc.exitCode === null) await server.stop();
  });
  await server.ready;
  const host = client(server.port);
  await host.open;
  host.send({t:'create',name:'Morgan',capacity:key==='duel'?4:2,...(key==='cities' && {friendlyRobber:true}),mode:E.lobbyMaps[key].mode,map:E.lobbyMaps[key].map});
  const joined = await host.wait(m=>m.t==='joined');
  host.send({t:'addBot',personality:'builder',difficulty:'hard'});
  const lobby = await host.wait(m=>m.players?.[1]?.bot);
  assert.equal(lobby.capacity,2);
  assert.equal(lobby.friendlyRobber,key==='cities');
  assert.equal(lobby.players[1].online,false);
  assert.equal(lobby.view,null);
  host.send({t:'removeBot',seat:1});
  host.send({t:'addBot',difficulty:'normal'});
  host.send({t:'ready',ready:true,revision:3});
  const {view} = await host.wait(m=>m.view);
  assert.ok(names.includes(view.players[1].name));
  const v = E.legalSettlements(view,0,true)[0];
  host.send({t:'act',action:{type:'setupSettlement',v}});
  const road = await host.wait(m=>m.view?.setup.need==='road');
  host.send({t:'act',action:{type:'setupRoad',e:E.legalRoads(road.view,0)[0]}});
  await host.wait(m=>m.view?.current===1);
  await server.stop();
  const saved = JSON.parse(fs.readFileSync(file)).rooms[0];
  assert.equal(saved.players[1].token,undefined);
  assert.equal(saved.players[1].name,view.players[1].name);
  const data=JSON.parse(fs.readFileSync(file));
  data.rooms[0].players[1].name=data.rooms[0].state.players[1].name='Builder Bot';
  fs.writeFileSync(file,JSON.stringify(data));
  server = startServer(file);
  await server.ready;
  const rejoined = client(server.port);
  await rejoined.open;
  rejoined.send({t:'join',token:joined.token,code:joined.code,rejoinOnly:true});
  const resumed = await rejoined.wait(m=>m.view?.seq>saved.state.seq);
  assert.equal(!!resumed.view.ck,key==='cities'||key==='chase');
  assert.equal(resumed.view.sea?.map,key==='chase'?'chase':undefined);
  assert.equal(resumed.friendlyRobber,lobby.friendlyRobber);
  assert.equal(resumed.view.friendlyRobber,lobby.friendlyRobber);
  if(key==='duel') {
    assert.equal(resumed.map,'duel');
    assert.equal(resumed.view.board.hexes.length,14);
    assert.equal(resumed.view.vpTarget,8);
  }
  assert.equal(resumed.view.players[1].name,'Builder Bot');
  assert.equal(resumed.view.seq,saved.state.seq+1);
  assert.equal(resumed.view.setup.need,'road');
  assert.equal(resumed.players[1].bot.personality,saved.players[1].bot.personality);
  assert.equal(resumed.players[1].bot.difficulty,'normal');
  assert.equal(resumed.view.players[1].res,null);
  rejoined.close();
});

test('lobby choices preserve land defaults and select the correct sea boards', () => {
  assert.deepEqual(Object.entries(E.lobbyMaps).map(([id,m])=>[id,m.section,m.mode,m.map]), [
    ['classic','Classic','classic','horizon'],
    ['duel','Classic','classic','duel'],
    ['cities','Castles & Raiders','cities','horizon'],
    ['horizon','Tides & Sails','sea','horizon'],
    ['isles','Tides & Sails','sea','isles'],
    ['passage','Tides & Sails','sea','passage'],
    ['chase','Island Chase (Castles & Raiders + Tides & Sails)','sea','chase']
  ]);
  for (const [id,entry] of Object.entries(E.lobbyMaps)) {
    const game=E.createGame(['A','B'],entry);
    assert.equal(!!game.ck,id==='cities'||id==='chase');
    assert.equal(game.sea?.map,entry.mode==='sea'?id:undefined);
    assert.ok(entry.hint);
  }
});

test('server assigns distinct personalities even when legacy clients request the same bot', async t => {
  const server=startServer(tmpFile());
  t.after(()=>server.stop());
  await server.ready;
  const host=client(server.port);
  await host.open;
  host.send({t:'create',capacity:4});
  await host.wait(m=>m.t==='joined');
  for (const difficulty of ['easy','normal','hard'])
    host.send({t:'addBot',difficulty,personality:'builder'});
  const lobby=await host.wait(m=>m.players?.length===4);
  assert.equal(new Set(lobby.players.map(p=>p.name)).size,4);
  const bots=lobby.players.slice(1).map(p=>p.bot);
  assert.deepEqual(bots.map(b=>b.difficulty),['easy','normal','hard']);
  assert.equal(new Set(bots.map(b=>b.personality)).size,3);
  host.close();
});

test('TV is display only, phones keep their seats and cannot join ordinary rooms',async t=>{
  const a=startServer(tmpFile());
  await a.ready;
  const host=client(a.port), ordinary=client(a.port);
  const [one,two,restore,extra]=Array.from({length:4},()=>client(a.port,'/play/ws'));
  const clients=[host,ordinary,one,two,restore,extra];
  t.after(async()=>{clients.forEach(c=>c.close());await a.stop();});
  await Promise.all(clients.map(c=>c.open));
  ordinary.send({t:'create'});
  const normal=await ordinary.wait(m=>m.t==='joined');
  extra.send({t:'join',code:normal.code,tv:false});
  await extra.wait(m=>m.t==='error' && /No TV/.test(m.msg));
  extra.send({t:'create',tv:true});
  await extra.wait(m=>m.t==='error' && /only join/.test(m.msg));
  host.send({t:'create',tv:true,mode:'cities'});
  const {code,token:hostToken,you}=await host.wait(m=>m.t==='joined'&&m.tv);
  assert.equal(you,-1);
  one.send({t:'join',code,name:'First',color:E.COLORS[3]});
  const {token}=await one.wait(m=>m.t==='joined'&&m.you===0);
  two.send({t:'join',code,name:'Second',color:E.COLORS[3]});
  const waiting=await host.wait(m=>m.t==='room'&&m.players.length===2);
  assert.equal(waiting.view,null);
  extra.send({t:'join',code,host:true,token:hostToken});
  await extra.wait(m=>m.t==='error'&&/rejoin/.test(m.msg));
  extra.send({t:'join',code});
  await extra.wait(m=>m.t==='error'&&/full/.test(m.msg));
  for (const c of [one,two]) c.send({t:'ready',ready:true,revision:waiting.revision});
  const room=await host.wait(m=>m.view?.spectator);
  assert.equal(room.view.players[0].color,E.COLORS[3]);
  assert.notEqual(room.view.players[1].color,E.COLORS[3]);
  assert.equal(JSON.stringify(room).includes(token),false);
  assert.equal(room.report,undefined);
  one.send({t:'portrait',data:'data:image/jpeg;base64,/9j/AA=='});
  await host.wait(m=>m.t==='portrait'&&m.seat===0&&m.data);
  const start=two.msgs.length;
  for(let i=0;i<20;i++)two.send({t:'emote',seat:0,key:'happy'});
  // A later portrait on the same connection marks the end of the burst.
  two.send({t:'portrait',data:'data:image/jpeg;base64,/9j/AA=='});
  for(const client of [host,two]){
    await client.wait(m=>m.t==='portrait'&&m.seat===1&&m.data);
    assert.equal(client.msgs.filter(m=>m.t==='emote'&&m.seat===1&&m.key==='happy').length,8);
  }
  assert.ok(!two.msgs.slice(start).some(m=>m.t==='error'||m.t==='kicked'));
  restore.send({t:'join',code,token,rejoinOnly:true});
  await one.wait(m=>m.t==='kicked');
  const seat=await restore.wait(m=>m.view);
  assert.equal(seat.you,0);
  assert.ok(seat.view.players[0].res);
  assert.equal(seat.view.players[1].res,null);
  const v=E.legalSettlements(seat.view,0,true)[0];
  const attempts=['setupSettlement','setupRoad','roll','buildRoad','offer','playKnight'];
  for (const type of attempts) host.send({t:'act',seat:0,action:{type,v}});
  // A settings update on the same socket marks the end of the attempted actions.
  host.send({t:'tvConfig',guestRematch:true});
  const unchanged=await host.wait(m=>m.guestRematch);
  assert.equal(unchanged.view.seq,room.view.seq);
  assert.equal(host.msgs.filter(m=>m.t==='error' && /display only/.test(m.msg)).length,attempts.length);
  restore.send({t:'tvPick',kind:'setupSettlement',seq:seat.view.seq,v:[v]});
  two.send({t:'act',seat:0,action:{type:'setupSettlement',v}});
  await two.wait(m=>m.t==='error');
  restore.send({t:'act',action:{type:'setupSettlement',v}});
  await host.wait(m=>m.view?.seq===1);
  assert.ok(!host.msgs.some(m=>m.t==='tvPick'));
  host.send({t:'kick',seat:0});
  host.send({t:'tvConfig',guestRematch:false});
  const kept=await host.wait(m=>m.view?.seq===1 && !m.guestRematch);
  assert.equal(kept.players[0].online,true);
  assert.equal(kept.players[0].name,'First');
  restore.close();
  await host.wait(m=>m.view?.seq===1 && !m.players[0].online);
  host.send({t:'standIn',seat:0,on:true});
  await host.wait(m=>m.players?.[0]?.standIn);
  extra.send({t:'join',code,token,rejoinOnly:true});
  await extra.wait(m=>m.you===0 && m.view && !m.players[0].standIn);
});

test('TV room closes while connected when idle',async t=>{
  const a=startServer(tmpFile(),{HEXLANDS_IDLE_MS:'150'});
  await a.ready;
  const host=client(a.port);
  t.after(async()=>{host.close();await a.stop();});
  await host.open;
  host.send({t:'create',tv:true});
  await host.wait(m=>m.fatal&&/inactivity/.test(m.msg));
});

test('spectator projection omits private data in every map and after victory',()=>{
  for(const opts of Object.values(E.lobbyMaps)){
    const s=E.createGame(['North','South'],{...opts,diceMode:'stack'});
    s.players[0].dev.push('PRIVATE');
    s.players[1].newDev.push('PRIVATE');
    s.players[0].res.sheep=3;
    s.log.push({msg:'PRIVATE',only:[0]});
    s.chronicle=['PRIVATE'];
    s.pending={type:'test',task:'PRIVATE'};
    s.trade={from:1,pending:[0],give:'PRIVATE'};
    for(const phase of ['setup','main','over']){
      s.phase=phase;
      const v=E.spectate(s);
      assert.equal(v.players[0].resCount,3);
      assert.equal(v.players[1].devCount,1);
      assert.doesNotMatch(JSON.stringify(v),/PRIVATE|"(stack|decks|devDeck|choices|chronicle|totalVP)":/);
      for(const player of v.players) for(const key of ["res","dev","newDev"]) assert.ok(!(key in player));
    }
  }
});

test('TV host and phone keep separate capabilities across a restart',async t=>{
  const file=tmpFile();
  const server=startServer(file);
  await server.ready;
  const host=client(server.port), phone=client(server.port,'/play/ws');
  await Promise.all([host.open,phone.open]);
  host.send({t:'create',tv:true});
  const tv=await host.wait(m=>m.t==='joined');
  phone.send({t:'join',code:tv.code});
  const guest=await phone.wait(m=>m.t==='joined');
  host.send({t:'tvConfig',guestRematch:true});
  await phone.wait(m=>m.guestRematch);
  host.close(); phone.close();
  await server.stop();
  const saved=startServer(file);
  await saved.ready;
  const display=client(saved.port), restored=client(saved.port,'/play/ws');
  t.after(async()=>{display.close();restored.close();await saved.stop();});
  await Promise.all([display.open,restored.open]);
  display.send({t:'join',host:true,code:tv.code,token:tv.token,rejoinOnly:true});
  await display.wait(m=>m.tv && m.host && m.you===-1 && m.guestRematch);
  restored.send({t:'join',code:tv.code,token:guest.token,rejoinOnly:true});
  await restored.wait(m=>m.tv && m.you===0 && m.guestRematch);
});

test('players share only their own validated cosmetic choices outside the game state',async t=>{
  const server=startServer(tmpFile());
  await server.ready;
  const a=client(server.port),b=client(server.port);
  t.after(async()=>{a.close();b.close();await server.stop()});
  await Promise.all([a.open,b.open]);
  const look={buildings:'japan',roads:'rome',ships:'nordic'};
  a.send({t:'create',name:'Red',look});
  const {code}=await a.wait(m=>m.t==='joined');
  b.send({t:'join',code,name:'Blue',look:{buildings:'gothic',ships:'__proto__',roads:['rome'],seat:0}});
  await b.wait(m=>m.t==='joined');
  for (const c of [a,b]) c.send({t:'ready',ready:true,revision:1});
  for(const socket of [a,b]){
    const room=await socket.wait(m=>m.t==='room'&&m.view);
    assert.deepEqual(room.players.map(p=>p.look),[look,{buildings:'gothic',ships:'classic',roads:'classic'}]);
    assert.ok(!room.view.players.some(p=>p.look));
  }
});

test('TV reconstructs one public theft without exposing either receipt or castle costs',()=>{
  const s=E.createGame(['Ada','Bo'],{mode:'cities'});
  s.log=[
    {seq:1,msg:'Ada stole one PRIVATE from Bo.',only:[0,1],steal:{from:1,to:0,item:'PRIVATE'}},
    {seq:2,msg:'PRIVATE',only:[0,1],play:{name:'Espionage',p:1,from:0,to:1,item:'PRIVATE'}},
    {seq:3,msg:'No one else sees this',only:[1]}
  ];
  const v=E.spectate(s);
  assert.equal(v.events.length,2);
  assert.equal(v.log[0],'Ada stole a card from Bo.');
  assert.deepEqual(v.events[0].steal,{from:1,to:0});
  assert.doesNotMatch(JSON.stringify(v),/PRIVATE|No one else|"next":/);
  assert.equal(v.ck.status[0].levels.length,3);
});

test('new rooms default to untimed offers and expose the host choice before joining',async()=>{
  const server=startServer(tmpFile());
  await server.ready;
  try{
    for(const options of [{},{timedOffers:true}]){
      const host=client(server.port);
      await host.open;
      host.send({t:'create',name:'Ann',tv:true,...options});
      const room=await host.wait(m=>m.t==='room');
      assert.equal(room.timedOffers,!!options.timedOffers);
      for(const prefix of ['/','/play/']){
        const res=await fetch('http://127.0.0.1:'+server.port+prefix+'offer-limit/'+room.code);
        assert.equal(await res.json(),room.timedOffers);
      }
      host.close();
    }
  }finally{await server.stop();}
});

test('ready votes follow the seat across reconnects and expire on roster changes', async t=>{
  const server=startServer(tmpFile());
  await server.ready;
  const clients=Array.from({length:3},()=>client(server.port));
  const [a,b,back]=clients;
  t.after(async()=>{clients.forEach(c=>c.close());await server.stop();});
  await Promise.all(clients.map(c=>c.open));
  a.send({t:'create',capacity:4});
  const {code,token}=await a.wait(m=>m.t==='joined');
  a.send({t:'ready',ready:true,revision:0});
  assert.equal((await a.wait(m=>m.players?.[0].ready)).view,null);
  b.send({t:'join',code});
  const lobby=await b.wait(m=>m.t==='room');
  assert.deepEqual(lobby.players.map(p=>p.ready),[false,false]);
  a.send({t:'ready',ready:true,seat:1,revision:lobby.revision});
  await b.wait(m=>m.players?.[0].ready);
  a.close();
  await b.wait(m=>m.players && !m.players[0].online);
  back.send({t:'join',code,token,rejoinOnly:true});
  assert.deepEqual((await back.wait(m=>m.t==='room')).players.map(p=>p.ready),[true,false]);
  b.send({t:'leaveLobby'});
  const solo=await back.wait(m=>m.players?.length===1);
  assert.equal(solo.players[0].ready,false);
  back.send({t:'ready',ready:true,revision:solo.revision});
  back.send({t:'addBot',difficulty:'easy'});
  const bots=await back.wait(m=>m.players?.[1]?.bot);
  assert.deepEqual(bots.players.map(p=>p.ready),[false,true]);
  back.send({t:'startBots'});
  back.send({t:'ready',ready:'true',revision:bots.revision});
  back.send({t:'ready',ready:true,revision:solo.revision});
  back.send({t:'removeBot',seat:1});
  await back.wait(m=>m.revision>bots.revision && m.players.length===1 && !m.view);
});

test('TV configuration resets consent and a stale vote cannot start a game',async t=>{
  const server=startServer(tmpFile());
  await server.ready;
  const host=client(server.port), phone=client(server.port,'/play/ws');
  t.after(async()=>{host.close();phone.close();await server.stop();});
  await Promise.all([host.open,phone.open]);
  host.send({t:'create',tv:true});
  const {code}=await host.wait(m=>m.t==='joined');
  phone.send({t:'join',code});
  const lobby=await phone.wait(m=>m.t==='room');
  phone.send({t:'ready',ready:true,revision:lobby.revision});
  await host.wait(m=>m.players?.[0]?.ready);
  host.send({t:'tvConfig',options:{mode:'cities',capacity:4}});
  const changed=await phone.wait(m=>m.mode==='cities');
  assert.equal(changed.players[0].ready,false);
  host.send({t:'addBot',difficulty:'easy'});
  const bots=await phone.wait(m=>m.players?.[1]?.bot);
  phone.send({t:'ready',ready:true,revision:changed.revision});
  phone.send({t:'ping'});
  await phone.wait(m=>m.t==='pong');
  assert.ok(!phone.msgs.some(m=>m.view));
  phone.send({t:'ready',ready:true,revision:bots.revision});
  await host.wait(m=>m.view?.spectator);
});

for(const seats of [3,4]) test(`a six-seat TV room starting with ${seats} keeps the original island and chosen colours`,async t=>{
  const server=startServer(tmpFile());
  await server.ready;
  const host=client(server.port);
  const phones=Array.from({length:5},()=>client(server.port,'/play/ws'));
  t.after(async()=>{for(const c of [host,...phones]) c.close();await server.stop();});
  await Promise.all([host,...phones].map(c=>c.open));
  host.send({t:'create',tv:true,capacity:6});
  const {code}=await host.wait(m=>m.t==='joined');
  for(const [i,c] of phones.entries()){
    c.send({t:'join',code,name:'Phone '+i,color:E.GRAND_COLORS[4+i%2]});
    await c.wait(m=>m.t==='joined');
  }
  const five=await host.wait(m=>m.players?.length===5);
  assert.deepEqual(five.players.map(p=>p.color),[4,5,0,1,2].map(i=>E.GRAND_COLORS[i]));
  host.send({t:'kick',seat:1});
  let lineup=await host.wait(m=>m.players?.length===4&&m.revision>five.revision);
  if(seats===3){
    host.send({t:'kick',seat:3});
    lineup=await host.wait(m=>m.players?.length===3&&m.revision>lineup.revision);
  }
  const palette=[4,0,5,1].slice(0,seats).map(i=>E.GRAND_COLORS[i]);
  assert.deepEqual(lineup.players.map(p=>p.color),palette);
  for(const i of [0,2,3,4].slice(0,seats)) phones[i].send({t:'ready',ready:true,revision:lineup.revision});
  const {view}=await host.wait(m=>m.view);
  assert.equal(view.board.hexes.length,19);
  assert.equal(view.partner,undefined);
  assert.deepEqual(view.players.map(p=>p.color),palette);
  assert.equal(view.grand,undefined);
});

test('a partner can restart the idle timer just once, including after a move and reconnect',async t=>{
  const file=tmpFile(),code='GRND';
  const players=Array.from({length:5},(_,i)=>({token:'token'+i,name:'Player '+i}));
  const state=E.createGame(players.map(p=>p.name));
  Object.assign(state,{phase:'main',rolled:true,turnNo:1});
  state.players[3].res.wood=4;
  state.bank.wood-=4;
  assert.ok(E.act(state,0,{type:'endTurn'}).ok);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify({saved:Date.now(),rooms:[
    {code,tv:true,hostToken:'host',mode:'classic',capacity:5,players,state}
  ]}));
  const server=startServer(file);
  await server.ready;
  const first=client(server.port,'/play/ws'),again=client(server.port,'/play/ws');
  t.after(async()=>{first.close();again.close();await server.stop();});
  await Promise.all([first.open,again.open]);
  const join={t:'join',code,token:players[3].token,rejoinOnly:true};
  first.send(join);
  await first.wait(m=>m.partnerMs>0);
  first.send({t:'act',action:{type:'extendPartner',seq:state.seq}});
  await first.wait(m=>m.view?.partnerExtended);
  first.send({t:'act',action:{type:'bankTrade',give:'wood',get:'ore'}});
  await first.wait(m=>m.view?.seq===state.seq+1);
  first.close();
  again.send(join);
  const {view}=await again.wait(m=>m.view);
  assert.equal(view.partnerExtended,true);
  again.send({t:'act',action:{type:'extendPartner',seq:view.seq}});
  await again.wait(m=>m.t==='error'&&/already extended/.test(m.msg));
  again.send({t:'act',action:{type:'endTurn'}});
  const next=await again.wait(m=>m.view?.current===1);
  assert.equal(next.view.partnerExtended,undefined);
});

test('seat colours preserve earlier picks and exhaust the original defaults first',()=>{
  const [red,blue,gold,green,purple,white]=E.GRAND_COLORS;
  for(let size=2;size<=6;size++){
    assert.deepEqual(E.seatColors(Array(size).fill(null)),E.GRAND_COLORS.slice(0,size));
    const prefs=[white,purple,white,undefined,'invalid',purple].slice(0,size);
    assert.deepEqual(E.seatColors(prefs),[white,purple,red,blue,gold,green].slice(0,size));
  }
});

test('a room saved with an old-format counteroffer loads, and its phones can finish the trade',async t=>{
  const file=tmpFile(), state=E.createGame(['Ann','Bo'],{first:0});
  Object.assign(state,{phase:'main',turnNo:1,rolled:true,dice:[2,3]});
  state.players[0].res.wood=2;state.players[1].res.ore=1;
  // Before the sender chose a partner, a counter replaced the offer and went back to its sender.
  state.trade={id:5,from:1,give:{ore:1},get:{wood:2},counter:true,pending:[0],declined:[]};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify({version:1,saved:Date.now(),rooms:[{code:'OLDT',tv:true,hostToken:'h',capacity:2,mode:'classic',map:'horizon',
    timedOffers:true,players:[{name:'Ann',token:'a'},{name:'Bo',token:'b'}],state,chat:[],games:1,touched:Date.now(),active:Date.now()}]}));
  const server=startServer(file);
  await server.ready;
  const phone=client(server.port,'/play/ws');
  t.after(async()=>{phone.close();await server.stop();});
  await phone.open;
  phone.send({t:'join',code:'OLDT',token:'a',rejoinOnly:true});
  const {view,offerMs}=await phone.wait(m=>m.view);
  assert.ok(offerMs>0,'the sender has a fresh limit to choose');
  assert.equal(view.trade.replies[1].status,'countered');
  phone.send({t:'act',action:{type:'respondTrade',offerId:5,seat:1,replyId:view.trade.replies[1].id,accept:true}});
  const done=await phone.wait(m=>m.view&&!m.view.trade);
  assert.deepEqual([done.view.players[0].res.wood,done.view.players[0].res.ore],[0,1]);
});
