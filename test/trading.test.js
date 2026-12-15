const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../shared/engine');

function table() {
  const s = E.createGame(['North', 'South'], { first: 0 });
  Object.assign(s, { phase: 'main', rolled: true, current: 0 });
  s.players[0].res.wood = 5;
  s.players[1].res.ore = 2;
  s.bank.wood -= 5;
  s.bank.ore -= 2;
  return s;
}
const offer = {type:'offerTrade',give:{wood:1},get:{ore:2}};
const counter = {type:'counterTrade',give:{ore:1},get:{wood:2}};
const accept = {type:'respondTrade', accept:true};

test('a counter switches the responder but preserves the turn', () => {
  const s = table();
  assert.ok(E.act(s,0,offer).ok);
  assert.equal(E.actor(s),1);
  assert.ok(E.act(s,1,{...counter,offerId:s.trade.id}).ok);
  assert.equal(E.actor(s),0);
  assert.equal(E.view(s,0).players[1].res,null);
  assert.ok(E.act(s,0,{...accept,offerId:s.trade.id}).ok);
  assert.equal(E.view(s,1).log.at(-1),"North accepted South’s offer and traded 2 wood for 1 ore.");
  assert.deepEqual(s.players.map(p=>[p.res.wood,p.res.ore]),[[3,1],[2,1]]);
  assert.equal(s.trade,null);
  assert.equal(s.current,0);
});

test('a pending trade blocks spending, self-dealing and invalid counters', () => {
  const s = table();
  assert.ok(E.act(s,0,offer).ok);
  const snapshot = structuredClone(s);
  for (const [p,action] of [[0,{type:'endTurn'}],[0,{type:'bankTrade',give:'wood',get:'ore'}],
    [0,counter],[0,accept],[1,{...counter,give:{ore:4}}],[1,{...counter,get:{ore:1}}]]) {
    assert.equal(E.act(s,p,{...action,offerId:s.trade.id}).ok,false);
    assert.deepEqual(s,snapshot);
  }
});

test('a delayed response cannot accept a replacement offer', () => {
  const s = table();
  assert.ok(E.act(s,0,offer).ok);
  const id = s.trade.id;
  assert.ok(E.act(s,0,{type:'cancelTrade',offerId:id}).ok);
  assert.ok(E.act(s,0,offer).ok);
  assert.equal(E.act(s,1,{...accept,offerId:id}).ok,false);
  assert.ok(E.act(s,1,{type:'respondTrade',accept:false,offerId:s.trade.id}).ok);
  assert.equal(s.players[0].res.wood,5);
  assert.equal(s.trade,null);
});
