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
// The sender's answer to one player: accept confirms an acceptance or takes a counter.
const settle = (s,seat,yes=true) => ({type:'respondTrade',offerId:s.trade.id,seat,replyId:s.trade.replies[seat].id,accept:yes});

test('a counter hands the choice back to the sender and preserves the turn', () => {
  const s = table();
  assert.ok(E.act(s,0,offer).ok);
  assert.equal(E.actor(s),1);
  assert.ok(E.act(s,1,{...counter,offerId:s.trade.id}).ok);
  assert.equal(E.actor(s),0);
  assert.equal(E.view(s,0).players[1].res,null);
  assert.ok(E.act(s,0,settle(s,1)).ok);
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

const batch=(give,get)=>({type:'bankTradeBatch',give,get});
test('multiple bank trades settle together and announce one receipt',()=>{
  const s=table();
  s.players[0].res.wheat=8;
  s.bank.wheat-=8;
  const seq=s.seq;
  assert.ok(E.act(s,0,batch({wheat:8},{ore:2})).ok);
  assert.deepEqual([s.seq,s.players[0].res.wheat,s.players[0].res.ore,s.bank.wheat,s.bank.ore],[seq+1,0,2,19,15]);
  assert.equal(s.log.at(-1).msg,'North traded 8 wheat with the bank for 2 ore.');
  assert.ok(s.log.at(-1).announce);
  assert.ok(E.act(s,0,{type:'bankTrade',give:'wood',get:'brick'}).ok);
});

test('best specific and generic harbour rates apply independently',()=>{
  const s=table();
  for(const type of ['any','wood']){
    const v=s.board.vertices.findIndex(v=>v.port?.type===type);
    s.buildings[v]={owner:0,type:'settlement'};
  }
  s.players[0].res.sheep=3;
  s.bank.sheep-=3;
  assert.ok(E.act(s,0,batch({wood:4,sheep:3},{brick:1,ore:2})).ok);
  const {wood,sheep,brick,ore}=s.players[0].res;
  assert.deepEqual([wood,sheep,brick,ore],[1,0,1,2]);
});

test('invalid batches leave all cards, events and statistics untouched',()=>{
  const s=table();
  s.players[0].res.wheat=4;
  s.bank.ore=0;
  const before=structuredClone(s);
  for(const [give,get] of [
    [{wood:4,wheat:4},{ore:2}], [{wood:4,wheat:4},{brick:1,ore:1}],
    [{wood:8},{brick:2}], [{wood:2},{brick:1}], [{wood:5},{brick:1}],
    [{wood:4},{wood:1}], [{wood:4},{brick:2}], [{wood:4},{}], [{},{}],
    ...[-1,1.5,'1',NaN,Infinity].map(n=>[{wood:4},{brick:n}]),
    [{wood:4,fake:4},{ore:1}], [{wood:4},{paper:1}], [null,{}], [[],{}]
  ]){
    assert.equal(E.act(s,0,batch(give,get)).ok,false);
    assert.deepEqual(s,before);
  }
});
