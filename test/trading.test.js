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
  assert.ok(E.act(s,0,{...accept,offerId:s.trade.id,partner:1,revision:s.seq}).ok);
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

function negotiation() {
  const s=E.createGame(['A','B','C','D','E','F'],{first:0});
  Object.assign(s,{phase:'main',rolled:true,current:0});
  for(const pl of s.players) Object.assign(pl.res,{wood:4,ore:2});
  assert.ok(E.act(s,0,offer).ok);
  const offerId=s.trade.id;
  const answer=(seat,a,revision=s.trade.responses[seat].revision)=>
    E.act(s,seat,{...a,offerId,revision});
  const choose=(partner,accept=true)=>({type:'respondTrade',offerId,partner,accept,
    revision:s.trade.responses[partner].revision});
  return {s,answer,choose};
}

test('concurrent replies are independent and counters settle only their own terms',()=>{
  const {s,answer,choose}=negotiation();
  const original=structuredClone(s.trade);
  assert.ok(answer(1,accept).ok);
  assert.ok(answer(2,counter).ok);
  const confirm=choose(2);
  assert.ok(answer(3,{...counter,get:{wood:3}}).ok);
  assert.ok(answer(4,{...accept,accept:false}).ok);
  assert.deepEqual(Object.values(E.spectate(s).trade.responses).map(r=>r.status),
    ['accepted','countered','countered','declined','pending']);
  assert.equal(E.actor(s),5);
  assert.ok(E.act(s,0,choose(3,false)).ok);
  assert.equal(s.trade.responses[3].status,'declined');
  assert.equal(s.trade.responses[1].status,'accepted');
  for (const key of ['id','from','give','get']) assert.deepEqual(s.trade[key],original[key]);
  assert.ok(E.act(s,0,confirm).ok);
  assert.equal(s.trade,null);
  assert.equal(E.act(s,0,confirm).ok,false);
  assert.deepEqual(s.players.map(p=>[p.res.wood,p.res.ore]),[[2,3],[4,2],[6,1],[4,2],[4,2],[4,2]]);
  assert.deepEqual(s.chronicle.stats.map(r=>[r.deals,r.paid,r.received]),
    [[1,2,1],[0,0,0],[1,1,2],[0,0,0],[0,0,0],[0,0,0]]);
});

test('stale decisions, unauthorized partners, duplicates and changed turns are atomic',()=>{
  const {s,answer,choose}=negotiation();
  assert.ok(answer(1,accept).ok);
  const old=choose(1);
  assert.ok(answer(1,{...accept,accept:false}).ok);
  assert.ok(answer(1,accept).ok);
  assert.ok(answer(2,counter).ok);
  const oldCounter=choose(2);
  assert.ok(answer(2,{...counter,get:{wood:3}}).ok);
  const before=structuredClone(s);
  for (const [p,a] of [[0,old],[0,oldCounter],[0,{...oldCounter,accept:false}],
      [0,choose(3)],[0,choose(1,false)],[3,choose(1)],[2,choose(2,false)],
      [1,{type:'cancelTrade',offerId:s.trade.id}],[0,{...choose(1),partner:'1'}]]) {
    assert.equal(E.act(s,p,a).ok,false);
    assert.deepEqual(s,before);
  }
  assert.equal(answer(1,accept).ok,false);
  assert.equal(answer(1,counter,0).ok,false);
  assert.equal(answer(2,{...counter,get:{wood:3}}).ok,false);
  assert.equal(answer(2,{...counter,get:{wood:-1}}).ok,false);
  assert.deepEqual(s,before);
  s.current=3;
  assert.equal(E.act(s,0,choose(1)).ok,false);
  assert.equal(answer(5,accept).ok,false);
});

test('both hands are rechecked privately and failed settlement leaves the offer usable',()=>{
  for(const action of [accept,counter]) {
    const {s,answer,choose}=negotiation();
    s.players[1].res.ore=0;
    const pending=structuredClone(s);
    assert.equal(answer(1,action).ok,false);
    assert.deepEqual(s,pending);
    s.players[1].res.ore=2;
    assert.ok(answer(1,action).ok);
    const confirm=choose(1), errors=[];
    for(const [i,k] of [[0,'wood'],[1,'ore']]) {
      const n=s.players[i].res[k];
      s.players[i].res[k]=0;
      const before=structuredClone(s);
      const result=E.act(s,0,confirm);
      assert.equal(result.ok,false);
      errors.push(result.error);
      assert.deepEqual(s,before);
      assert.equal(E.view(s,1-i).players[i].res,null);
      s.players[i].res[k]=n;
    }
    assert.equal(errors[0],errors[1]);
    assert.ok(E.act(s,0,confirm).ok);
  }
});

test('declining the final counter closes the offer, withdrawal invalidates every reply',()=>{
  for(const withdraw of [false,true]) {
    const {s,answer,choose}=negotiation();
    for(let i=1;i<5;i++) assert.ok(answer(i,{...accept,accept:false}).ok);
    assert.ok(answer(5,counter).ok);
    assert.equal(E.actor(s),0);
    const confirm=choose(5);
    assert.ok(E.act(s,0,withdraw?{type:'cancelTrade',offerId:s.trade.id}:choose(5,false)).ok);
    assert.equal(s.trade,null);
    assert.equal(E.act(s,0,confirm).ok,false);
    assert.equal(E.actor(s),0);
  }
});

test('upgrade restores legacy pending and declined seats, retiring overwritten counters',()=>{
  const {s}=negotiation();
  delete s.trade.responses;
  s.trade.declined=[s.trade.pending.shift()];
  E.upgrade(s);
  assert.equal(s.trade.responses[1].status,'declined');
  assert.equal(E.actor(s),2);
  assert.ok(E.act(s,2,{...accept,offerId:s.trade.id}).ok);
  const restored=E.upgrade(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.trade,s.trade);
  assert.ok(E.act(restored,0,{...accept,partner:2,offerId:s.trade.id,revision:s.seq}).ok);
  s.trade={id:s.seq,from:2,counter:true,pending:[0],declined:[],give:counter.give,get:counter.get};
  E.upgrade(s);
  assert.equal(s.trade,null);
  assert.equal(E.actor(s),0);
  assert.ok(E.act(s,0,offer).ok);
});
