// "Replace with bot": the host lets a stand-in bot play a disconnected player's seat, with the
// same hand and pieces, until the player rejoins with their token and takes over.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../shared/engine');
const { scheduler, brain } = require('../shared/ai/scheduler');

const SERVER = path.join(__dirname, '..', 'server.js');
let nextPort = 32300 + Math.floor(Math.random() * 500);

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
  const stop = () => new Promise((resolve) => {
    if (proc.exitCode != null) return resolve();
    proc.on('exit', resolve); proc.kill('SIGTERM');
  });
  return { port, ready, stop, log: () => out };
}

function client(port, p = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${p}`);
  const msgs = [], waiters = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    msgs.push(m);
    for (const w of waiters.slice()) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  const open = new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return {
    ws, msgs, open,
    send: (m) => ws.send(JSON.stringify(m)),
    // Only messages after `from` count, so a test can wait for something new.
    wait: (pred, from = 0, ms = 5000) => new Promise((resolve, reject) => {
      const hit = msgs.slice(from).find(pred);
      if (hit) return resolve(hit);
      const w = { pred: (m) => pred(m), resolve };
      waiters.push(w);
      setTimeout(() => reject(new Error('timed out; got ' + JSON.stringify(msgs.map((m) => m.t)))), ms);
    }),
    last: () => msgs.filter((m) => m.t === 'room').pop(),
    close: () => new Promise((r) => { if (ws.readyState === 3) return r(); ws.on('close', r); ws.close(); }),
  };
}
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-standin-')), 'data', 'rooms.json');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function placeSetup(c, seat) {
  const at = c.msgs.length;
  const s = c.last().view;
  const v = E.legalSettlements(s, seat, true)[0];
  c.send({ t: 'act', action: { type: 'setupSettlement', v } });
  const after = await c.wait((m) => m.t === 'room' && m.view?.buildings[v], at);
  const e = after.view.board.vertices[v].edges.find((x) => after.view.roads[x] === undefined);
  c.send({ t: 'act', action: { type: 'setupRoad', e } });
  await c.wait((m) => m.t === 'room' && m.view?.roads[e] === seat, at);
}

async function twoPlayerRoom(port) {
  const ann = client(port); await ann.open;
  ann.send({ t: 'create', name: 'Ann', capacity: 2 });
  const j0 = await ann.wait((m) => m.t === 'joined');
  const bo = client(port); await bo.open;
  bo.send({ t: 'join', code: j0.code, name: 'Bo' });
  const j1 = await bo.wait((m) => m.t === 'joined');
  for (const c of [ann,bo]) c.send({t:'ready',ready:true,revision:1});
  await ann.wait((m) => m.t === 'room' && m.view);
  return { ann, bo, code: j0.code, annToken: j0.token, boToken: j1.token };
}

test('scheduler plays a stand-in seat with its owner\'s state and stops when it is removed', () => {
  const room = { code: 'S', players: [{ token: 'a' }, { token: 'b', standIn: { personality: 'builder', difficulty: 'normal' } }],
    sockets: [{}, null], state: E.createGame(['Ann', 'Bo'], { first: 1 }) };
  const queue = [];
  const clock = { setTimeout(run, ms) { const j = { run, ms }; queue.push(j); return j; }, clearTimeout(j) { const i = queue.indexOf(j); if (i >= 0) queue.splice(i, 1); } };
  const schedule = scheduler(new Map([[room.code, room]]), (r, type) => schedule(r, type), clock);
  assert.ok(brain(room.players[1]));
  assert.equal(brain(room.players[0]), undefined);
  schedule(room);
  assert.equal(queue.length, 1);
  assert.ok(queue[0].ms > 0, 'a stand-in turn is paced, not instant');
  queue.shift().run();
  assert.equal(Object.values(room.state.buildings).filter((b) => b.owner === 1).length, 1);
  // The player is back: the next wake-up finds nothing to do and nothing more is queued.
  delete room.players[1].standIn;
  schedule(room);
  assert.equal(queue.length, 0);
  assert.equal(E.actor(room.state), 1);
});

test('a stand-in plays through every turn type in each mode without stalling', () => {
  for (const options of [{}, { mode: 'sea', map: 'horizon' }, { mode: 'cities' }]) {
    const room = { code: 'M', tv: true, players: ['A', 'B', 'C'].map((n) => ({ token: n, standIn: { personality: 'builder', difficulty: 'normal' } })),
      sockets: [null, null, null], state: E.createGame(['A', 'B', 'C'], { ...options, first: 0 }) };
    const queue = [];
    const clock = { setTimeout(run, ms) { const j = { run, ms }; queue.push(j); return j; }, clearTimeout(j) { const i = queue.indexOf(j); if (i >= 0) queue.splice(i, 1); } };
    const schedule = scheduler(new Map([[room.code, room]]), (r, type) => schedule(r, type), clock);
    const quiet = console.error; console.error = () => {};
    try {
      schedule(room);
      for (let i = 0; i < 400 && room.state.turnNo < 12 && room.state.phase !== 'over'; i++) {
        const job = queue.find((j) => j.run.length === 0 && j.ms < 25000) || queue[0];
        assert.ok(job, `stalled in ${options.mode || 'classic'} at ${JSON.stringify(room.state.pending)}`);
        queue.splice(queue.indexOf(job), 1);
        job.run();
      }
    } finally { console.error = quiet; }
    assert.ok(room.state.turnNo >= 12 || room.state.phase === 'over', `${options.mode || 'classic'} reached turn ${room.state.turnNo}`);
  }
});

test('host replaces an offline player with a bot; the player rejoins mid-turn and takes over', async (t) => {
  const srv = startServer(tmpFile());
  await srv.ready;
  const { ann, bo, code, boToken } = await twoPlayerRoom(srv.port);
  const extra = [];
  t.after(async () => { for (const c of [ann, bo, ...extra]) await c.close(); await srv.stop(); });

  await placeSetup(ann, 0);
  let at = ann.msgs.length;
  await bo.close();
  await ann.wait((m) => m.t === 'room' && m.players[1].online === false, at);
  // Seat 1 is up and away: nothing happens on its own.
  await pause(1600);
  assert.equal(E.actor(ann.last().view), 1);
  assert.equal(ann.last().view.seq, 2);

  // Refused: the host's own seat, an online seat, an unknown seat, before the bot flag exists.
  ann.send({ t: 'standIn', seat: 0, on: true });
  ann.send({ t: 'standIn', seat: 5, on: true });
  ann.send({ t: 'standIn', seat: 1, on: 'yes' });
  await pause(200);
  assert.equal(ann.last().players.some((p) => p.standIn), false);

  at = ann.msgs.length;
  ann.send({ t: 'standIn', seat: 1, on: true });
  const marked = await ann.wait((m) => m.t === 'room' && m.players[1].standIn, at);
  assert.equal(marked.players[1].bot, undefined, 'a stand-in is not a lobby bot');
  assert.ok(marked.chat.some((c) => /bot is playing for Bo/.test(c.msg)));
  // The bot places Bo's settlement, keeping Bo's seat and colour.
  const placed = await ann.wait((m) => m.t === 'room' && Object.values(m.view.buildings).some((b) => b.owner === 1), at);
  assert.equal(placed.view.players[1].name, 'Bo');
  assert.equal(E.actor(placed.view), 1, 'still Bo\'s setup turn: the road is next');

  // Bo comes back with the same token before the bot's road: they take over mid-turn.
  const back = client(srv.port); extra.push(back); await back.open;
  back.send({ t: 'join', code, token: boToken, rejoinOnly: true });
  assert.equal((await back.wait((m) => m.t === 'joined')).you, 1);
  const mine = await back.wait((m) => m.t === 'room' && m.view);
  assert.equal(mine.players[1].standIn, undefined);
  assert.equal(mine.players[1].online, true);
  await pause(1600);
  const now = back.last().view;
  assert.equal(E.actor(now), 1, 'the bot stopped when Bo returned');
  assert.equal(Object.values(now.roads).filter((o) => o === 1).length, Object.values(mine.view.roads).filter((o) => o === 1).length);
  const v = +Object.keys(now.buildings).find((k) => now.buildings[k].owner === 1);
  const e = now.board.vertices[v].edges.find((x) => now.roads[x] === undefined);
  at = back.msgs.length;
  back.send({ t: 'act', action: { type: 'setupRoad', e } });
  await back.wait((m) => m.t === 'room' && m.view?.roads[e] === 1, at);
});

test('the host can return a stand-in seat, and only the host can set one', async (t) => {
  const srv = startServer(tmpFile());
  await srv.ready;
  const { ann, bo, code } = await twoPlayerRoom(srv.port);
  t.after(async () => { for (const c of [ann, bo]) await c.close(); await srv.stop(); });
  await ann.close();
  await bo.wait((m) => m.t === 'room' && m.players[0].online === false);
  bo.send({ t: 'standIn', seat: 0, on: true });
  await pause(300);
  assert.equal(bo.last().players[0].standIn, undefined, 'a guest at the table cannot replace the host');
  // The host rejoins and replaces/returns Bo after Bo drops.
  const ann2 = client(srv.port); await ann2.open;
  t.after(() => ann2.close());
  const tokens = JSON.parse(JSON.stringify(ann.msgs.find((m) => m.t === 'joined')));
  ann2.send({ t: 'join', code, token: tokens.token, rejoinOnly: true });
  await ann2.wait((m) => m.t === 'room' && m.view);
  let at = ann2.msgs.length;
  await bo.close();
  await ann2.wait((m) => m.t === 'room' && m.players[1].online === false, at);
  at = ann2.msgs.length;
  ann2.send({ t: 'standIn', seat: 1, on: true });
  await ann2.wait((m) => m.t === 'room' && m.players[1].standIn, at);
  at = ann2.msgs.length;
  ann2.send({ t: 'standIn', seat: 1, on: false });
  const returned = await ann2.wait((m) => m.t === 'room' && !m.players[1].standIn, at);
  assert.ok(returned.chat.some((c) => /returned Bo's seat/.test(c.msg)));
});

test('a stand-in survives a restart; an unreadable one is dropped safely', async () => {
  const file = tmpFile();
  const a = startServer(file);
  await a.ready;
  const { ann, bo, code, annToken, boToken } = await twoPlayerRoom(a.port);
  let at = ann.msgs.length;
  await bo.close();
  await ann.wait((m) => m.t === 'room' && m.players[1].online === false, at);
  at = ann.msgs.length;
  ann.send({ t: 'standIn', seat: 1, on: true });
  await ann.wait((m) => m.t === 'room' && m.players[1].standIn, at);
  await ann.close();
  await a.stop();
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(saved.rooms[0].players[1].standIn);
  assert.equal(saved.rooms[0].players[1].token, boToken);

  // Restored: Ann plays her setup and the stand-in answers for Bo.
  const b = startServer(file);
  await b.ready;
  const ann2 = client(b.port); await ann2.open;
  ann2.send({ t: 'join', code, token: annToken, rejoinOnly: true });
  const room = await ann2.wait((m) => m.t === 'room' && m.view);
  assert.equal(room.players[1].standIn, true);
  await placeSetup(ann2, 0);
  await ann2.wait((m) => m.t === 'room' && Object.values(m.view.buildings).some((x) => x.owner === 1));
  await ann2.close();
  await b.stop();

  // A stand-in this version cannot read is dropped and the room still loads.
  const again = JSON.parse(fs.readFileSync(file, 'utf8'));
  again.rooms[0].players[1].standIn = { personality: 'nope', difficulty: 'normal' };
  fs.writeFileSync(file, JSON.stringify(again));
  const c = startServer(file);
  await c.ready;
  assert.match(c.log(), /restored 1 room/);
  const ann3 = client(c.port); await ann3.open;
  ann3.send({ t: 'join', code, token: annToken, rejoinOnly: true });
  const restored = await ann3.wait((m) => m.t === 'room' && m.view);
  assert.equal(restored.players[1].standIn, undefined);
  await ann3.close();
  await c.stop();
});

test('TV: the screen can replace an offline phone, phones cannot, and the phone reclaims its seat', async (t) => {
  const srv = startServer(tmpFile());
  await srv.ready;
  const host = client(srv.port), one = client(srv.port, '/play/ws'), two = client(srv.port, '/play/ws');
  const later = [];
  t.after(async () => { for (const c of [host, one, two, ...later]) await c.close(); await srv.stop(); });
  await Promise.all([host.open, one.open, two.open]);
  host.send({ t: 'create', tv: true, mode: 'sea', map: 'horizon' });
  const { code } = await host.wait((m) => m.t === 'joined');
  one.send({ t: 'join', code, name: 'Uno' });
  await one.wait((m) => m.t === 'joined');
  two.send({ t: 'join', code, name: 'Dos' });
  const { token } = await two.wait((m) => m.t === 'joined');
  await host.wait((m) => m.t === 'room' && m.players.length === 2);
  for (const c of [one,two]) c.send({t:'ready',ready:true,revision:2});
  await host.wait((m) => m.view?.spectator);
  let at = host.msgs.length;
  await two.close();
  await host.wait((m) => m.t === 'room' && m.players[1].online === false, at);
  one.send({ t: 'standIn', seat: 1, on: true });
  await one.wait((m) => m.t === 'error' && /Phones/.test(m.msg));
  at = host.msgs.length;
  host.send({ t: 'standIn', seat: 1, on: true });
  await host.wait((m) => m.t === 'room' && m.players[1].standIn, at);
  const back = client(srv.port, '/play/ws'); later.push(back); await back.open;
  back.send({ t: 'join', code, token, rejoinOnly: true });
  assert.equal((await back.wait((m) => m.t === 'joined')).you, 1);
  const r = await host.wait((m) => m.t === 'room' && m.players[1].online && !m.players[1].standIn, at);
  assert.equal(r.players[1].name, 'Dos');
});
