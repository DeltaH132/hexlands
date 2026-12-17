// The idle warning (WCAG 2.2.1): ten minutes before an idle room closes every screen is told the
// close time; a Stay from anyone in the room moves the close to 30 minutes after the stay.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');
const E = require('../shared/engine');
const idle = require('../shared/idle');
const IdleWarning = require('../public/idleWarning');
const tableAnnouncements = require('../public/announcements');

const MIN = 60e3;
const CFG = { idleMs: 60 * MIN, warnMs: 10 * MIN, stayMs: 30 * MIN };
const T0 = 1e12;

// ---------- deadline math ----------

test('defaults: warn at 50 minutes, close at 60, a stay buys 30', () => {
  assert.equal(idle.IDLE_MS, 60 * MIN);
  assert.equal(idle.WARN_MS, 10 * MIN);
  assert.equal(idle.STAY_MS, 30 * MIN);
});

test('an untouched room warns at 50 minutes and closes at 60', () => {
  const r = { active: T0 };
  assert.equal(idle.deadline(r, CFG.idleMs, CFG.stayMs), T0 + 60 * MIN);
  assert.equal(idle.warnAt(r, CFG.warnMs, CFG.idleMs, CFG.stayMs), T0 + 50 * MIN);
  assert.equal(idle.status(r, T0 + 50 * MIN - 1, CFG), 'open');
  assert.equal(idle.status(r, T0 + 50 * MIN, CFG), 'warn');
  assert.equal(idle.status(r, T0 + 60 * MIN - 1, CFG), 'warn');
  assert.equal(idle.status(r, T0 + 60 * MIN, CFG), 'closed');
});

test('Stay: the room closes 30 minutes after it, and warns again 20 minutes after it', () => {
  const r = { active: T0 };
  const at = T0 + 52 * MIN;
  idle.stay(r, at);
  assert.equal(idle.deadline(r, CFG.idleMs, CFG.stayMs), at + 30 * MIN);
  assert.equal(idle.status(r, at, CFG), 'open');
  assert.equal(idle.status(r, at + 20 * MIN - 1, CFG), 'open');
  assert.equal(idle.status(r, at + 20 * MIN, CFG), 'warn');
  assert.equal(idle.status(r, at + 30 * MIN, CFG), 'closed');
  // A second stay during the second warning: another 30 minutes from then.
  idle.stay(r, at + 25 * MIN);
  assert.equal(idle.deadline(r, CFG.idleMs, CFG.stayMs), at + 55 * MIN);
});

test('activity still resets the full hour, and a stay never brings the close forward', () => {
  const r = { active: T0 };
  idle.stay(r, T0 + 55 * MIN);
  r.active = T0 + 60 * MIN; // somebody played after the stay
  assert.equal(idle.deadline(r, CFG.idleMs, CFG.stayMs), T0 + 120 * MIN);
  assert.equal(idle.status(r, T0 + 85 * MIN, CFG), 'open');
  // Stay pressed early (5 minutes after a move): the hour from the move is later, so it holds.
  const early = { active: T0 };
  idle.stay(early, T0 + 5 * MIN);
  assert.equal(idle.deadline(early, CFG.idleMs, CFG.stayMs), T0 + 60 * MIN);
  // A stay is not "activity": it does not reset the hour.
  assert.equal(idle.humanActivity({ t: 'stay' }), false);
});

test('check(): one warning per close time, an all-clear when it lifts', () => {
  const r = { active: T0 };
  assert.equal(idle.check(r, T0 + 49 * MIN, CFG), null);
  const w = idle.check(r, T0 + 50 * MIN, CFG);
  assert.deepEqual(w, { t: 'idleWarning', closesAt: T0 + 60 * MIN, ms: 10 * MIN });
  assert.equal(idle.check(r, T0 + 51 * MIN, CFG), null, 'sent once');
  idle.stay(r, T0 + 55 * MIN);
  assert.deepEqual(idle.check(r, T0 + 55 * MIN, CFG), { t: 'idleWarning', closesAt: null });
  assert.equal(idle.check(r, T0 + 56 * MIN, CFG), null);
  assert.equal(idle.check(r, T0 + 75 * MIN, CFG).closesAt, T0 + 85 * MIN);
  r.active = T0 + 76 * MIN;
  assert.equal(idle.check(r, T0 + 76 * MIN, CFG).closesAt, null);
  assert.equal(r.warned, undefined);
});

test('restore: a saved stay is kept, junk and future stays are cleaned up', () => {
  const now = T0;
  assert.equal(idle.savedStay({ stayed: now - 5 * MIN }, now), now - 5 * MIN);
  assert.equal(idle.savedStay({ stayed: now + MIN }, now), now);
  assert.equal(idle.savedStay({ stayed: 'junk' }, now), undefined);
  assert.equal(idle.savedStay({}, now), undefined);
  // Restored with active an hour gone but a recent stay: the stay keeps it open.
  const r = { active: idle.savedActive({ active: now - 70 * MIN }, now, now), stayed: idle.savedStay({ stayed: now - 25 * MIN }, now) };
  assert.equal(idle.idle(r, now, CFG.idleMs, CFG.stayMs), false);
  assert.equal(idle.status(r, now, CFG), 'warn');
  assert.equal(idle.idle({ active: NaN }, now, CFG.idleMs, CFG.stayMs), true);
});

// ---------- client pieces that run without a browser ----------

test('countdown text and announcements', () => {
  assert.equal(IdleWarning.clock(10 * MIN), '10:00');
  assert.equal(IdleWarning.clock(61e3), '1:01');
  assert.equal(IdleWarning.clock(500), '0:01');
  assert.equal(IdleWarning.clock(-5), '0:00');
  assert.equal(IdleWarning.spoken(10 * MIN), 'Room closes in 10 minutes due to inactivity. Press Stay to keep playing.');
  assert.equal(IdleWarning.spoken(60e3), 'Room closes in 1 minute due to inactivity. Press Stay to keep playing.');
  const channel = { textContent: '', ownerDocument: null };
  const announce = tableAnnouncements(channel);
  announce.say('Room closes in 10 minutes due to inactivity. Press Stay to keep playing.');
  assert.match(channel.textContent, /^Room closes in 10 minutes/);
});

// ---------- the real server ----------

const SERVER = path.join(__dirname, '..', 'server.js');
// A port the OS just handed out, so parallel test runs on this machine do not collide.
const freePort = () => new Promise((resolve) => {
  const srv = require('node:net').createServer().listen(0, () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});
async function startServer(file, env = {}) {
  const port = await freePort();
  const proc = spawn(process.execPath, [SERVER], {
    env: { ...process.env, ...env, PORT: String(port), HEXLANDS_ROOMS_FILE: file }, stdio: ['ignore', 'pipe', 'pipe'],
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
    m.at = Date.now();
    msgs.push(m);
    for (const w of waiters.slice()) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  const open = new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return {
    msgs, open, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(),
    // Only messages after index `from`.
    wait: (pred, ms = 6000, from = 0) => new Promise((resolve, reject) => {
      const hit = msgs.slice(from).find(pred);
      if (hit) return resolve(hit);
      const w = { pred, resolve };
      waiters.push(w);
      setTimeout(() => { if (waiters.includes(w)) reject(new Error('timed out; got ' + JSON.stringify(msgs.map((m) => m.t)))); }, ms);
    }),
  };
}
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-idlewarn-')), 'data', 'rooms.json');
const warned = (m) => m.t === 'idleWarning' && m.closesAt != null;
const cleared = (m) => m.t === 'idleWarning' && m.closesAt === null;
const closedMsg = (m) => m.t === 'error' && m.fatal && /inactivity/.test(m.msg);
// Times on the wire are checked only against causal bounds, never against how quickly the
// server got round to something: a busy machine may run the 1 s idle sweep late, so the warning
// can arrive with anything from WARN_MS down to almost nothing left. Every server stamp
// (room.active, room.stayed) is bracketed by a client time taken before the message that set it
// was sent and a reply received after the server handled it (same machine, same clock).
const IDLE = 6000, WARN = 3000, STAY = 5000;
const ENV = { HEXLANDS_IDLE_MS: String(IDLE), HEXLANDS_IDLE_WARN_MS: String(WARN), HEXLANDS_IDLE_STAY_MS: String(STAY) };
// The server handles one socket's messages in order, so a pong proves the earlier message is done.
async function settled(c) { const from = c.msgs.length; c.send({ t: 'ping' }); return (await c.wait((m) => m.t === 'pong', 6000, from)).at; }
// A warning is sent only inside the last WARN ms and before the close, and before it is received.
function sane(w, label) {
  assert.ok(w.ms > 0 && w.ms <= WARN, `${label}: warned ${w.ms} ms before the close (WARN ${WARN})`);
  assert.ok(w.closesAt - w.ms <= w.at, `${label}: sent after it arrived`);
}

test('server: every seat and the TV host get the warning; a Stay clears it for all and buys STAY_MS', async (t) => {
  const s = await startServer(tmpFile(), ENV);
  await s.ready;
  const screen = client(s.port), a = client(s.port, '/play/ws'), b = client(s.port, '/play/ws');
  t.after(async () => { screen.close(); a.close(); b.close(); await s.stop(); });
  await Promise.all([screen.open, a.open, b.open]);
  screen.send({ t: 'create', tv: true });
  const { code } = await screen.wait((m) => m.t === 'joined');
  a.send({ t: 'join', code, name: 'Ann', tv: true });
  await a.wait((m) => m.t === 'joined');
  const joinSent = Date.now();
  b.send({ t: 'join', code, name: 'Bo', tv: true });
  await b.wait((m) => m.t === 'joined');
  const joinDone = await settled(b);
  const all = [screen, a, b];
  const w = await Promise.all(all.map((c) => c.wait(warned, IDLE + 4000)));
  // Same close time for everyone: IDLE after the last join.
  assert.equal(new Set(w.map((m) => m.closesAt)).size, 1);
  assert.ok(w[0].closesAt >= joinSent + IDLE && w[0].closesAt <= joinDone + IDLE,
    `closes ${w[0].closesAt - joinSent} ms after the join was sent (IDLE ${IDLE})`);
  w.forEach((m, i) => sane(m, 'seat ' + i));
  // A phone presses Stay (it is allowed through the phone door).
  const marks = all.map((c) => c.msgs.length);
  const stayAt = Date.now();
  a.send({ t: 'stay' });
  const clears = await Promise.all(all.map((c, i) => c.wait(cleared, 6000, marks[i])));
  // The all-clear goes out after the stay is handled.
  const stayDone = Math.max(...clears.map((m) => m.at));
  // It comes back WARN before a close STAY after the stay.
  const again = await screen.wait(warned, STAY + 4000, screen.msgs.indexOf(clears[0]) + 1);
  assert.ok(again.closesAt >= stayAt + STAY && again.closesAt <= stayDone + STAY,
    `closes ${again.closesAt - stayAt} ms after the stay (STAY ${STAY})`);
  sane(again, 'after the stay');
  assert.ok(again.at >= stayAt + STAY - WARN, `warned again ${again.at - stayAt} ms after the stay`);
  // This time the TV host presses Stay.
  const m2 = all.map((c) => c.msgs.length);
  screen.send({ t: 'stay' });
  await Promise.all(all.map((c, i) => c.wait(cleared, 6000, m2[i])));
  // Nobody presses: closed for everyone.
  await Promise.all(all.map((c) => c.wait(closedMsg, STAY + 6000)));
});

test('server: playing clears the warning; a stranger cannot press Stay', async (t) => {
  const s = await startServer(tmpFile(), ENV);
  await s.ready;
  const a = client(s.port), stranger = client(s.port);
  t.after(async () => { a.close(); stranger.close(); await s.stop(); });
  await Promise.all([a.open, stranger.open]);
  a.send({ t: 'create', name: 'Ann', capacity: 2 });
  await a.wait((m) => m.t === 'joined');
  const first = await a.wait(warned, IDLE + 4000);
  let mark = a.msgs.length;
  stranger.send({ t: 'stay' }); // not in the room
  await settled(stranger);
  const chatSent = Date.now();
  a.send({ t: 'chat', msg: 'still here' });
  const c = await a.wait(cleared, 6000, mark);
  // The chat reset the full IDLE: the next warning closes IDLE after it, not at a stay's time.
  mark = a.msgs.indexOf(c) + 1;
  const w = await a.wait(warned, IDLE + 4000, mark);
  assert.ok(w.closesAt >= chatSent + IDLE && w.closesAt <= c.at + IDLE, `closes ${w.closesAt - chatSent} ms after the chat`);
  assert.ok(w.closesAt > first.closesAt);
  sane(w, 'after the chat');
});

test('server: a stay survives a restart and a rejoining screen is told the countdown', async (t) => {
  const file = tmpFile();
  const firstServer = await startServer(file, { HEXLANDS_IDLE_MS: String(60 * MIN) });
  await firstServer.ready;
  const p = client(firstServer.port);
  await p.open;
  p.send({ t: 'create', name: 'Ann', capacity: 2 });
  const { code, token } = await p.wait((m) => m.t === 'joined');
  p.send({ t: 'stay' });
  await settled(p);
  p.close();
  await firstServer.stop();
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  const room = saved.rooms.find((r) => r.code === code);
  assert.ok(Number.isFinite(room.stayed), 'stayed was not saved');
  // Last activity long gone; the stay 1 s ago. With STAY 5 s and WARN 3 s the room is already in
  // its warning on restart, and the close time is exactly the saved stay + STAY.
  room.active = Date.now() - 60e3;
  room.stayed = Date.now() - 1000;
  fs.writeFileSync(file, JSON.stringify(saved));
  const second = await startServer(file, ENV);
  await second.ready;
  assert.match(second.log(), /restored 1 room/);
  const back = client(second.port);
  t.after(async () => { back.close(); await second.stop(); });
  await back.open;
  back.send({ t: 'join', code, token, rejoinOnly: true });
  await back.wait((m) => m.t === 'joined');
  const w = await back.wait(warned, 6000);
  assert.equal(w.closesAt, room.stayed + STAY, 'the restored close time moved');
  sane(w, 'after the restart');
  await back.wait(closedMsg, STAY + 6000);
});
