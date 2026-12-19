// A room where no person has done anything for HEXLANDS_IDLE_MS (an hour) is closed: clients are
// sent back to the lobby, the code is freed, and the save no longer holds it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../shared/engine');
const idle = require('../shared/idle');

const HOUR = 3600e3;
const SERVER = path.join(__dirname, '..', 'server.js');
let nextPort = 33700 + Math.floor(Math.random() * 500);

// ---------- fake clock ----------

// The server's idle bookkeeping, run against a clock the test moves by hand.
function table(clock) {
  const rooms = new Map(), closed = [];
  const room = (code, extra = {}) => {
    const r = { code, touched: clock.now, active: clock.now, ...extra };
    rooms.set(code, r);
    return r;
  };
  // What server.js does for a message from a person and for a bot move.
  const message = (r, m) => { if (idle.humanActivity(m)) r.active = clock.now; };
  const botMove = (r) => { r.touched = clock.now; };
  const sweep = () => idle.sweep(rooms, (r) => { rooms.delete(r.code); closed.push(r.code); }, clock.now, HOUR);
  return { rooms, closed, room, message, botMove, sweep };
}

test('fake clock: a room nobody touches closes after an hour, lobby rooms included', () => {
  const clock = { now: 1e12 };
  const t = table(clock);
  t.room('GAME', { state: {} });
  t.room('LOBY', { state: null });
  t.room('TVRM', { tv: true });
  clock.now += HOUR - 60e3;
  assert.deepEqual(t.sweep(), []);
  clock.now += 60e3;
  assert.deepEqual(t.sweep().sort(), ['GAME', 'LOBY', 'TVRM']);
  assert.equal(t.rooms.size, 0);
});

test('fake clock: a person acting resets the hour; pings, portraits and rejoins do not', () => {
  const clock = { now: 1e12 };
  const t = table(clock);
  const r = t.room('ABCD');
  for (const m of [{ t: 'act', action: { type: 'roll' } }, { t: 'chat', msg: 'hi' }, { t: 'emote', key: 'gg' },
    { t: 'join', code: 'ABCD', name: 'New' }, { t: 'kick', seat: 1 }, { t: 'standIn', seat: 1, on: true }]) {
    clock.now += 50 * 60e3;
    t.message(r, m);
    assert.deepEqual(t.sweep(), [], `${m.t} should keep the room open`);
  }
  clock.now += 30 * 60e3;
  for (const m of [{ t: 'ping' }, { t: 'portrait', data: '' }, { t: 'join', code: 'ABCD', token: 'abc', rejoinOnly: true }]) {
    t.message(r, m);
    clock.now += 10 * 60e3;
  }
  assert.deepEqual(t.sweep(), ['ABCD']);
});

test('fake clock: bot moves keep a room changing but do not keep it open', () => {
  const clock = { now: 1e12 };
  const t = table(clock);
  const r = t.room('BOTS', { tv: true });
  for (let i = 0; i < 61; i++) { clock.now += 60e3; t.botMove(r); t.sweep(); }
  assert.equal(r.touched, clock.now);
  assert.deepEqual(t.closed, ['BOTS']);
});

test('fake clock: a restored room keeps its last activity; older saves fall back sensibly', () => {
  const now = 1e12;
  assert.equal(idle.savedActive({ active: now - 30e3, touched: now - 1e3 }, now - 2e3, now), now - 30e3);
  // Saved before room.active existed: last change of any kind, then the time of the save.
  assert.equal(idle.savedActive({ touched: now - 40e3 }, now - 2e3, now), now - 40e3);
  assert.equal(idle.savedActive({}, now - 2e3, now), now - 2e3);
  assert.equal(idle.savedActive({ active: 'junk' }, undefined, now), now);
  // A clock that ran ahead never leaves a room open longer than an hour from now.
  assert.equal(idle.savedActive({ active: now + HOUR }, now, now), now);
  assert.equal(idle.idle({ active: now - HOUR + 1 }, now, HOUR), false);
  assert.equal(idle.idle({ active: now - HOUR }, now, HOUR), true);
  assert.equal(idle.idle({ active: NaN }, now, HOUR), true);
});

test('the message names the timeout', () => {
  assert.equal(idle.idleMessage(HOUR), 'This game was closed after an hour of inactivity.');
  assert.equal(idle.idleMessage(90 * 60e3), 'This game was closed after 90 minutes of inactivity.');
  assert.equal(idle.idleMessage(2 * HOUR), 'This game was closed after 2 hours of inactivity.');
});

// ---------- the real server, with a short timeout ----------

function startServer(file, env = {}) {
  const port = nextPort++;
  const proc = spawn(process.execPath, [SERVER], {
    env: { ...process.env, ...env, PORT: String(port), HEXLANDS_ROOMS_FILE: file },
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
  const stop = (sig = 'SIGTERM') => new Promise((resolve) => {
    if (proc.exitCode !== null || proc.signalCode) return resolve();
    proc.on('exit', resolve); proc.kill(sig);
  });
  return { port, ready, stop, log: () => out };
}

function client(port, url = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${url}`);
  const msgs = [], waiters = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    msgs.push(m);
    for (const w of waiters.slice()) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  const open = new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return {
    msgs, open,
    send: (m) => ws.send(JSON.stringify(m)),
    wait: (pred, ms = 6000) => new Promise((resolve, reject) => {
      const hit = msgs.find(pred);
      if (hit) return resolve(hit);
      waiters.push({ pred, resolve });
      setTimeout(() => reject(new Error('timed out; got ' + JSON.stringify(msgs.map((m) => m.t)))), ms);
    }),
    close: () => ws.close(),
  };
}

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-idle-')), 'data', 'rooms.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const savedCodes = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).rooms.map((r) => r.code);
// The server saves right after it tells the clients, so give it a moment.
async function until(check, ms = 2000) {
  const end = Date.now() + ms;
  while (!check()) { if (Date.now() > end) return false; await sleep(25); }
  return true;
}
const closedMsg = (m) => m.t === 'error' && m.fatal && /closed after .* of inactivity/.test(m.msg);

test('server: an idle game closes for everyone, frees its code and leaves the save', async (t) => {
  const file = tmpFile();
  const s = startServer(file, { HEXLANDS_IDLE_MS: '600' });
  await s.ready;
  const a = client(s.port), b = client(s.port), late = client(s.port);
  t.after(async () => { a.close(); b.close(); late.close(); await s.stop(); });
  await Promise.all([a.open, b.open, late.open]);
  a.send({ t: 'create', name: 'Ann', capacity: 2 });
  const { code, token } = await a.wait((m) => m.t === 'joined');
  b.send({ t: 'join', code, name: 'Bo' });
  await b.wait(m=>m.t==='joined');
  for (const c of [a,b]) c.send({t:'ready',ready:true,revision:1});
  await b.wait((m) => m.t === 'room' && m.view);
  await Promise.all([a.wait(closedMsg), b.wait(closedMsg)]);
  assert.ok(await until(() => s.log().includes(`closed idle room(s) ${code}`)), s.log());
  late.send({ t: 'join', code, token, rejoinOnly: true });
  assert.match((await late.wait((m) => m.t === 'error')).msg, /No game/);
  assert.ok(await until(() => !savedCodes(file).includes(code)));
});

test('server: a person chatting keeps the room open; bots playing do not', async (t) => {
  const s = startServer(tmpFile(), { HEXLANDS_IDLE_MS: '1200' });
  await s.ready;
  const human = client(s.port), screen = client(s.port);
  t.after(async () => { human.close(); screen.close(); await s.stop(); });
  await Promise.all([human.open, screen.open]);
  // A lobby room whose only player keeps chatting.
  human.send({ t: 'create', name: 'Ann', capacity: 2 });
  await human.wait((m) => m.t === 'joined');
  // A TV room with two bots: they play nonstop, and nobody else does anything.
  screen.send({ t: 'create', tv: true });
  await screen.wait((m) => m.t === 'joined');
  screen.send({ t: 'addBot', difficulty: 'normal' });
  screen.send({ t: 'addBot', difficulty: 'normal' });
  await screen.wait((m) => m.t === 'room' && m.players.length === 2);
  screen.send({ t: 'startBots' });
  const started = Date.now();
  for (let i = 0; Date.now() - started < 3200; i++) {
    human.send({ t: 'chat', msg: 'still here ' + i });
    await sleep(200);
  }
  assert.ok(!human.msgs.some(closedMsg), 'the chatting player was sent away');
  const gone = screen.msgs.find(closedMsg);
  assert.ok(gone, 'the bots-only room stayed open');
  const before = screen.msgs.slice(0, screen.msgs.indexOf(gone));
  assert.ok(before.some((m) => m.t === 'room' && m.view?.seq > 5), 'the bots never played');
  // Once the chat stops, the hour runs out for this room too.
  await human.wait(closedMsg, 4000);
});

test('server: last activity survives a restart, older saves fall back, closed rooms stay closed', async (t) => {
  const file = tmpFile();
  // A restart keeps room.active as it was saved.
  const a = startServer(file, { HEXLANDS_IDLE_MS: String(HOUR) });
  await a.ready;
  const p = client(a.port);
  await p.open;
  p.send({ t: 'create', name: 'Ann', capacity: 2 });
  const { code, token } = await p.wait((m) => m.t === 'joined');
  p.close();
  await a.stop();
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  const room = saved.rooms.find((r) => r.code === code);
  assert.ok(Number.isFinite(room.active));

  // Back up with a 3 s timeout and the room's last activity 2 s ago: it must close about a second
  // in, not 3 s after the restart. A second room was saved by a version without room.active.
  room.active = Date.now() - 2000;
  const state = E.createGame(['A', 'B']);
  saved.rooms.push({ code: 'OLDV', capacity: 2, mode: 'classic', players: [{ name: 'A', token: 'tA' }, { name: 'B', token: 'tB' }],
    state, chat: [], games: 1, touched: Date.now() - 2000 });
  fs.writeFileSync(file, JSON.stringify(saved));
  const b = startServer(file, { HEXLANDS_IDLE_MS: '3000' });
  await b.ready;
  const up = Date.now();
  assert.match(b.log(), /restored 2 room/);
  const back = client(b.port), old = client(b.port);
  t.after(async () => { back.close(); old.close(); await b.stop('SIGKILL'); });
  await Promise.all([back.open, old.open]);
  back.send({ t: 'join', code, token, rejoinOnly: true });
  old.send({ t: 'join', code: 'OLDV', token: 'tA', rejoinOnly: true });
  await Promise.all([back.wait((m) => m.t === 'joined'), old.wait((m) => m.t === 'joined')]);
  await Promise.all([back.wait(closedMsg), old.wait(closedMsg)]);
  assert.ok(Date.now() - up < 2600, `closed ${Date.now() - up} ms after the restart`);

  // The close was saved at once: even a crash right after it (no SIGTERM save) cannot bring the
  // rooms back on the next start, however long that server's timeout is.
  assert.ok(await until(() => savedCodes(file).length === 0), 'the close was not saved');
  await b.stop('SIGKILL');
  const c = startServer(file, { HEXLANDS_IDLE_MS: String(HOUR) });
  await c.ready;
  const again = client(c.port);
  t.after(async () => { again.close(); await c.stop(); });
  await again.open;
  again.send({ t: 'join', code, token, rejoinOnly: true });
  assert.match((await again.wait((m) => m.t === 'error')).msg, /No game/);
});

test('server: a restart does not resurrect a room that went idle while it was down', async (t) => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const state = E.createGame(['A', 'B']);
  const room = (code, active) => ({ code, capacity: 2, mode: 'classic', players: [{ name: 'A', token: 't' + code }, { name: 'B', token: 'u' + code }],
    state, chat: [], games: 1, touched: Date.now(), active });
  // Recently changed (bots, say) but nobody has acted for over an hour.
  fs.writeFileSync(file, JSON.stringify({ version: 1, saved: Date.now(), rooms: [room('STAL', Date.now() - HOUR - 1000), room('LIVE', Date.now() - 60e3)] }));
  const s = startServer(file);
  await s.ready;
  assert.match(s.log(), /restored 1 room/);
  const c = client(s.port);
  t.after(async () => { c.close(); await s.stop(); });
  await c.open;
  c.send({ t: 'join', code: 'STAL', token: 'tSTAL', rejoinOnly: true });
  assert.match((await c.wait((m) => m.t === 'error')).msg, /No game/);
  c.send({ t: 'join', code: 'LIVE', token: 'tLIVE', rejoinOnly: true });
  assert.equal((await c.wait((m) => m.t === 'joined')).you, 0);
});
