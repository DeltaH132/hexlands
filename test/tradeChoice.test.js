// The player who offers a trade chooses who to trade with. Answers move no cards.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../shared/engine');
const { step } = require('../shared/ai/bot');
const { scheduler } = require('../shared/ai/scheduler');
const { banter } = require('../shared/ai/banter');
const tableAnnouncements = require('../public/announcements');

function table(n = 4, mode) {
  const s = E.createGame(['Ann', 'Bo', 'Cleo', 'Dev', 'Eve', 'Finn'].slice(0, n), { first: 0, mode });
  Object.assign(s, { phase: 'main', rolled: true, current: 0, turnNo: 3, dice: [3, 5] });
  for (const pl of s.players) for (const r of ['wood', 'ore']) { pl.res[r] = 3; s.bank[r] -= 3; }
  return s;
}
const act = (s, p, type, more = {}) => E.act(s, p, { type, offerId: s.trade?.id, ...more });
const ok = (...args) => { const r = act(...args); assert.ok(r.ok, r.error); };
const offer = (s, more) => ok(s, 0, 'offerTrade', { give: { wood: 1 }, get: { ore: 1 }, ...more });
const answer = (s, p, accept) => ok(s, p, 'respondTrade', { accept });
const counter = (s, p, give = { ore: 1 }, get = { wood: 2 }) => ok(s, p, 'counterTrade', { give, get });
const settle = (s, seat, accept = true) => ({ seat, replyId: s.trade.replies[seat]?.id, accept });
const hands = s => s.players.map(p => [p.res.wood, p.res.ore]);
const statuses = s => Object.fromEntries(E.tradeSeats(s).map(x => [x.seat, x.status]));
// The action is refused and nothing at all changed.
function refused(s, p, type, more, message) {
  const before = structuredClone(s), r = act(s, p, type, more);
  assert.equal(r.ok, false, `${type} by ${p}`);
  if (message) assert.match(r.error, message);
  assert.deepEqual(s, before);
}

test('several players accept and counter at once, and no cards move until the sender confirms', () => {
  const s = table(6), start = hands(s);
  offer(s);
  answer(s, 1, true); counter(s, 2); answer(s, 3, false); answer(s, 4, true); counter(s, 5, { ore: 3 }, { wood: 1 });
  assert.deepEqual(statuses(s), { 1: 'accepted', 2: 'countered', 3: 'declined', 4: 'accepted', 5: 'countered' });
  assert.deepEqual([s.trade.give.wood, s.trade.get.ore], [1, 1], 'the original offer stands');
  assert.deepEqual(hands(s), start);
  ok(s, 0, 'respondTrade', settle(s, 4));
  assert.deepEqual(hands(s), [[2, 4], [3, 3], [3, 3], [3, 3], [4, 2], [3, 3]]);
  assert.equal(s.trade, null);
  assert.equal(E.view(s, 2).log.at(-1), 'Ann traded 1 wood with Eve for 1 ore.');
});

test('accepting a counter trades on its terms; declining one keeps the other answers', () => {
  const s = table();
  offer(s);
  answer(s, 1, true); counter(s, 2); counter(s, 3, { ore: 2 }, { wood: 3 });
  assert.deepEqual([E.tradeTerms(s.trade, 1).give.wood, E.tradeTerms(s.trade, 2).give.wood], [1, 2]);
  ok(s, 0, 'respondTrade', settle(s, 2, false));
  assert.deepEqual(statuses(s), { 1: 'accepted', 2: 'declined', 3: 'countered' });
  ok(s, 0, 'respondTrade', settle(s, 3));
  assert.deepEqual(hands(s), [[0, 5], [3, 3], [3, 3], [6, 1]]);
  assert.equal(s.trade, null);
  assert.deepEqual(s.chronicle.stats.map(r => [r.deals, r.paid, r.received]), [[1, 3, 2], [0, 0, 0], [0, 0, 0], [1, 2, 3]]);
});

test('a recipient can change their answer until the offer closes', () => {
  const s = table(3);
  offer(s);
  answer(s, 1, true); answer(s, 1, false); counter(s, 1); counter(s, 1, { ore: 1 }, { wood: 3 }); answer(s, 1, true);
  assert.deepEqual(statuses(s), { 1: 'accepted', 2: 'pending' });
  const stale = settle(s, 1);
  answer(s, 1, false);
  refused(s, 0, 'respondTrade', stale, /changed/);
  refused(s, 0, 'respondTrade', settle(s, 1), /declined/);
  ok(s, 0, 'cancelTrade');
  refused(s, 1, 'respondTrade', { accept: true });
});

test('the offer closes when everyone has declined, including a declined counter', () => {
  const s = table(3);
  offer(s);
  answer(s, 1, false); counter(s, 2);
  ok(s, 0, 'respondTrade', settle(s, 2, false));
  assert.equal(s.trade, null);
  assert.match(s.log.at(-1).msg, /Everyone declined/);
  // One recipient uses the same flow.
  offer(s, { to: 2 });
  assert.deepEqual(statuses(s), { 2: 'pending' });
  refused(s, 1, 'respondTrade', { accept: true }, /not for you/);
  refused(s, 1, 'counterTrade', { give: { ore: 1 }, get: { wood: 1 } }, /not for you/);
  answer(s, 2, true);
  assert.ok(s.trade);
  answer(s, 2, false);
  assert.equal(s.trade, null);
});

test('stale, duplicate, foreign and out-of-turn actions are refused without side effects', () => {
  const s = table();
  offer(s);
  answer(s, 1, true); counter(s, 2);
  refused(s, 1, 'respondTrade', { accept: true }, /already accepted/);
  refused(s, 2, 'counterTrade', { give: { ore: 1 }, get: { wood: 2 } }, /already sent/);
  refused(s, 1, 'respondTrade', settle(s, 1), /Only the player who made the offer/);
  refused(s, 3, 'respondTrade', settle(s, 2), /Only the player who made the offer/);
  refused(s, 0, 'respondTrade', settle(s, 1, false), /no counteroffer/);
  refused(s, 0, 'respondTrade', { seat: 3, replyId: undefined, accept: true }, /who answered/);
  refused(s, 0, 'respondTrade', { accept: true }, /who answered/);
  for (const seat of ['1', '__proto__', 0, 9, 1.5, null]) refused(s, 0, 'respondTrade', { ...settle(s, 1), seat });
  refused(s, 1, 'respondTrade', {}, /Accept or decline/);
  refused(s, 0, 'counterTrade', { give: { wood: 1 }, get: { ore: 1 } });
  refused(s, 0, 'offerTrade', { give: { wood: 1 }, get: { ore: 1 } }, /Resolve the trade/);
  refused(s, 1, 'cancelTrade');
  refused(s, 0, 'endTurn');
  const old = { offerId: s.trade.id, ...settle(s, 1) };
  ok(s, 0, 'respondTrade', old);
  refused(s, 0, 'respondTrade', old, /No trade/);
  offer(s);
  answer(s, 1, true);
  refused(s, 0, 'respondTrade', old, /changed/);
});

test('both hands are checked again on confirmation, and a failure leaves the offer usable', () => {
  const s = table(3);
  offer(s);
  answer(s, 1, true); answer(s, 2, true);
  s.players[1].res.ore = 0;
  refused(s, 0, 'respondTrade', settle(s, 1), /^That trade is not available right now$/);
  s.players[0].res.wood = 0;
  refused(s, 0, 'respondTrade', settle(s, 2), /You don't have/);
  s.players[0].res.wood = 1;
  ok(s, 0, 'respondTrade', settle(s, 2));
  assert.deepEqual(hands(s)[2], [4, 2]);
});

test('lacking the cards is told to that player only', () => {
  const s = table(3);
  s.players[1].res.ore = 0;
  offer(s);
  const others = [0, 2].map(p => JSON.stringify(E.view(s, p)));
  refused(s, 1, 'respondTrade', { accept: true }, /You don't have/);
  assert.deepEqual([0, 2].map(p => JSON.stringify(E.view(s, p))), others);
  // Declining reads the same whether or not they held the cards.
  answer(s, 1, false);
  assert.equal(s.log.at(-1).msg, 'Bo declined the trade.');
  assert.equal(E.view(s, 0).players[1].res, null);
  // The TV learns the answers, never the terms.
  counter(s, 2);
  assert.deepEqual(E.spectate(s).trade, { from: 0, pending: [], replies: { 1: { status: 'declined' }, 2: { status: 'countered' } } });
});

test('whose move it is: recipients in parallel, and the sender from the first answer to settle', () => {
  const s = table();
  offer(s);
  assert.deepEqual([E.actor(s), E.awaited(s)], [1, [1, 2, 3]]);
  answer(s, 1, false);
  assert.deepEqual([E.actor(s), E.awaited(s)], [2, [2, 3]]);
  answer(s, 3, true);
  assert.deepEqual([E.actor(s), E.awaited(s)], [2, [2, 0]]);
  counter(s, 2);
  assert.deepEqual([E.actor(s), E.awaited(s)], [0, [0]]);
  assert.equal(s.current, 0);
});

test('saved trades in the old format load, keep their answers and can be finished', () => {
  const saved = trade => { const s = table(); s.trade = trade; return E.upgrade(JSON.parse(JSON.stringify(s))); };
  const plain = saved({ id: 7, from: 0, give: { wood: 1 }, get: { ore: 1 }, counter: false, pending: [2, 3], declined: [1] });
  assert.deepEqual(statuses(plain), { 1: 'declined', 2: 'pending', 3: 'pending' });
  answer(plain, 2, true);
  ok(plain, 0, 'respondTrade', settle(plain, 2));
  assert.equal(plain.trade, null);

  // An old counter had replaced the offer. The current player still gets to answer it.
  for (const accept of [true, false]) {
    const s = saved({ id: 8, from: 2, give: { ore: 1 }, get: { wood: 2 }, counter: true, pending: [0], declined: [] });
    assert.deepEqual(statuses(s), { 2: 'countered' });
    assert.deepEqual(E.awaited(s), [0]);
    ok(s, 0, 'respondTrade', settle(s, 2, accept));
    assert.equal(s.trade, null);
    assert.deepEqual(hands(s)[0], accept ? [1, 4] : [3, 3]);
  }
  for (const broken of [{}, { id: 9, from: 0, pending: [] }, { id: 9, from: 8, give: { wood: 1 }, get: { ore: 1 }, pending: [0] },
    { id: 9, from: 2, give: { wood: 1 }, get: { ore: 1 }, pending: [3] }, { id: 9, from: 0, give: 'x', get: null, pending: [1] }]) {
    const s = saved(broken);
    assert.equal(s.trade, null);
    ok(s, 0, 'endTurn');
  }
  // The new format survives a save untouched.
  const s = table();
  offer(s); answer(s, 1, true); counter(s, 2);
  const again = E.upgrade(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(again.trade, s.trade);
  ok(again, 0, 'respondTrade', settle(again, 2));
});

function room(players, state, more) {
  const jobs = [], sent = [];
  const clock = { setTimeout(run, ms) { const j = { run, ms }; jobs.push(j); return j; }, clearTimeout(j) { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); } };
  const r = { code: 'T', players, state, chat: [], ...more };
  const schedule = scheduler(new Map([[r.code, r]]), (x, type) => { sent.push(type); schedule(x, type); }, clock);
  const fire = pick => { const j = jobs.find(pick); assert.ok(j, 'a job is queued'); jobs.splice(jobs.indexOf(j), 1); j.run(); };
  return { r, jobs, sent, schedule, fire, move: () => fire(j => j.ms < 25000), expire: () => fire(j => j.ms === 25000) };
}
const bot = { bot: { personality: 'builder', difficulty: 'hard' } };

test('bots answer a human offer and then wait for the human to choose', () => {
  const s = table(3);
  const { r, jobs, schedule, move } = room([{}, bot, bot], s);
  offer(s);
  schedule(r);
  move(); move();
  assert.deepEqual(s.trade?.pending ?? [], []);
  assert.equal(jobs.length, 0, 'no bot acts for the human, and an untimed offer has no clock');
});

test('a bot sender settles an acceptance, a poor counter and an all-declined offer', () => {
  for (const [reply, end] of [[s => answer(s, 1, true), 1], [s => counter(s, 1, { ore: 1 }, { wood: 2, wheat: 1 }), 0], [s => answer(s, 1, false), 0]]) {
    const s = E.createGame(['Bolt', 'Luna'], { first: 0, rng: () => .32 });
    Object.assign(s, { phase: 'main', current: 0, turnNo: 3, rolled: true, dice: [3, 5] });
    s.buildings[0] = { owner: 0, type: 'settlement' };
    Object.assign(s.players[0].res, { wheat: 2, ore: 2, wood: 2 });
    s.players[1].res.ore = 1;
    Object.assign(s.bank, { ore: 16, wheat: 17, wood: 17 });
    const { r, schedule, move } = room([{ bot: { m: 0 } }, {}], s);
    schedule(r);
    move();
    assert.ok(s.trade, 'the bot asks for the ore it needs');
    reply(s);
    schedule(r);
    if (s.trade) move();
    assert.equal(s.trade, null);
    assert.equal(s.chronicle.stats[0].deals, end);
  }
});

test('a stand-in can finish a group offer it did not make', () => {
  const s = table(4);
  s.players[1].res.ore = s.players[2].res.ore = 1;
  const { r, schedule, move } = room([{ standIn: bot.bot }, {}, {}, {}], s);
  offer(s);
  answer(s, 1, false); answer(s, 2, true);
  schedule(r);
  move();
  assert.equal(s.trade, null);
  assert.equal(s.chronicle.stats[2].deals, 1);
  assert.ok(step(s, 0, bot.bot, {}, assert.fail));
});

test('a timed offer gives the sender one fresh limit to choose, and never renews again', () => {
  const s = table(3);
  const { r, jobs, sent, schedule, expire } = room([{}, {}, {}], s, { tv: true, timedOffers: true });
  offer(s);
  schedule(r);
  const first = jobs[0];
  answer(s, 1, true); schedule(r);
  const second = jobs[0];
  assert.notEqual(second, first);
  answer(s, 1, false); schedule(r);
  answer(s, 1, true); schedule(r);
  counter(s, 2); schedule(r);
  assert.deepEqual(jobs, [second]);
  first.run();
  assert.ok(s.trade, 'the replaced limit does nothing');
  expire();
  assert.equal(s.trade, null);
  assert.deepEqual(sent, ['cancelTrade']);
});

test('all-bot games with 2 to 6 seats and every mode trade without stalling', () => {
  let deals = 0;
  for (const [n, mode] of [[2, 'classic'], [3, 'classic'], [4, 'classic'], [6, 'classic'], [3, 'cities'], [4, 'sea']]) {
    const s = E.createGame(Array.from({ length: n }, (_, i) => 'Bot ' + i), { mode, first: 0 }), memory = {};
    const kinds = ['trader', 'builder', 'explorer', 'warlord'];
    for (let i = 0; s.phase !== 'over' && s.turnNo < 60 && i < 4000; i++) {
      const [p] = E.awaited(s);
      step(s, p, { personality: kinds[p % 4], difficulty: 'hard' }, memory, assert.fail);
    }
    assert.ok(s.phase === 'over' || s.turnNo >= 60, `${n} ${mode} stalled on turn ${s.turnNo}`);
    deals += s.chronicle.stats.reduce((sum, x) => sum + x.deals, 0);
  }
  assert.ok(deals > 0, 'bots still trade with each other');
});

test('table talk comes from the bot in the deal, only once the offer closes', () => {
  const s = table(3), r = { players: [{}, bot, {}], state: s, chat: [] };
  const say = (actor, previous, accepted) => banter(r, 'respondTrade', actor, previous, accepted, 1e6, () => 0);
  offer(s);
  const t = s.trade;
  answer(s, 1, true);
  assert.equal(say(1, t, true), undefined);
  ok(s, 0, 'respondTrade', settle(s, 1));
  assert.equal(say(0, t, true).seat, 1);
});

test('answers are announced inside the open trade dialog, and its outcome after it closes', () => {
  const s = table(3), region = {}, channel = {};
  let modal = { querySelector: () => region }, close;
  channel.ownerDocument = { addEventListener: (_, f) => { close = f; }, querySelector: () => modal };
  const update = tableAnnouncements(channel);
  offer(s);
  update(E.view(s, 0));
  answer(s, 1, true);
  update(E.view(s, 0));
  assert.equal(region.textContent, 'Bo accepted Ann’s trade offer.');
  ok(s, 0, 'respondTrade', settle(s, 1));
  update(E.view(s, 0));
  assert.equal(channel.textContent, undefined);
  modal = null;
  close();
  assert.match(channel.textContent, /Ann traded 1 wood with Bo for 1 ore\.$/);
});
