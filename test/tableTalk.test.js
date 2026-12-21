const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const {decide,step}=require('../shared/ai/bot');
const {scheduler}=require('../shared/ai/scheduler');
const {banter}=require('../shared/ai/banter');

function table(){
  const s=E.createGame(['Bolt','Luna'],{first:0,rng:()=>.32});
  Object.assign(s,{phase:'main',current:0,turnNo:3,rolled:true,dice:[3,5]});
  s.buildings[0]={owner:0,type:'settlement'};
  Object.assign(s.players[0].res,{wheat:2,ore:2,wood:2});
  s.players[1].res.ore=1;
  Object.assign(s.bank,{ore:16,wheat:17,wood:17});
  return {state:s,players:[{bot:{personality:'builder',difficulty:'hard'}},{}],
    chat:[],mode:'classic',code:'TEST'};
}

test('offer only surplus, reserve the city cost, then spend after a fair counter',()=>{
  const {state:s}=table(), memory=[];
  const play=()=>step(s,0,{m:0},memory,assert.fail);
  assert.deepEqual(play(),{type:'offerTrade',to:1,give:{wood:1},get:{ore:1}});
  assert.ok(E.act(s,1,{type:'counterTrade',offerId:s.trade.id,give:{ore:1},get:{wood:2}}).ok);
  assert.equal(play().accept,true);
  assert.equal(play().type,'buildCity');
});

test('no repeated asks on decline, no requests to offline seats or likely winners',()=>{
  const {state:s}=table(), memory=[];
  const v=E.view(s,0);
  v.players[1].vp=9;
  assert.notEqual(decide(v,{m:0}).type,'offerTrade');
  assert.notEqual(step(structuredClone(s),0,{m:0},[],assert.fail,[1]).type,'offerTrade');
  assert.equal(step(s,0,{m:0},memory,assert.fail).type,'offerTrade');
  assert.ok(E.act(s,1,{type:'respondTrade',offerId:s.trade.id,accept:false}).ok);
  assert.notEqual(step(s,0,{m:0},memory,assert.fail).type,'offerTrade');
});

test('same public clues produce the same offer regardless of who holds the ore',()=>{
  const {state:s}=table();
  s.players.push(structuredClone(s.players[1]));
  Object.assign(s.players[2].res,{ore:0,brick:1});
  s.bank.brick--;
  const choose=()=>decide(E.view(s,0),{m:0},()=>.5);
  const offer=choose();
  assert.equal(offer.type,'offerTrade');
  [s.players[1].res,s.players[2].res]=[s.players[2].res,s.players[1].res];
  assert.deepEqual(choose(),offer);
});

test('chat does not renew an offer and a stale deadline cannot cancel another deal',()=>{
  for (const counter of [false,true]){
    const room=table(), s=room.state, jobs=new Set();
    const clock={setTimeout(fn,ms){const j={fn,ms};jobs.add(j);return j;},clearTimeout(j){jobs.delete(j);}};
    const schedule=scheduler(new Map([[room.code,room]]),r=>schedule(r),clock);
    step(s,0,{m:0},[],assert.fail);
    schedule(room);
    const [job]=jobs;
    assert.equal(job.ms,25000);
    schedule(room);
    assert.deepEqual([...jobs],[job]);
    if(counter){
      assert.ok(E.act(s,1,{type:'counterTrade',offerId:s.trade.id,give:{ore:1},get:{wood:2}}).ok);
      schedule(room);
    }
    jobs.delete(job);
    job.fn();
    assert.equal(s.trade?.from,counter?0:undefined);
    assert.equal(jobs.size,1);
  }
});

test('banter respects cooldown and never quotes private card data',()=>{
  const room=table();
  const say=now=>banter(room,'steal',0,null,null,now,()=>0);
  room.state.players[0].dev=['private_sentinel'];
  const first=say(1000);
  assert.equal(first.seat,0);
  assert.ok(!first.msg.includes('private_sentinel'));
  room.chat.push(first);
  assert.equal(say(30000),undefined);
  room.state.turnNo+=2;
  assert.equal(say(15000),undefined);
  assert.notEqual(say(31000).msg,first.msg);
});

test('untimed rooms leave TV and bot offers pending without expiry',()=>{
  for(const tv of [true,false]){
    const room=table();
    room.tv=tv;
    room.timedOffers=false;
    step(room.state,0,{m:0},[],assert.fail);
    if(tv) room.players[0]={};
    const schedule=scheduler(new Map([[room.code,room]]),assert.fail,{setTimeout:assert.fail});
    schedule(room);
    assert.equal(room.expiry,undefined);
    assert.deepEqual(room.state.trade.pending,[1]);
  }
});

test('an accepted offer wakes a bot or stand-in exactly once, even after the last reply',()=>{
  for(const holder of ['bot','standIn']) {
    const room=table(), s=room.state, jobs=new Set(), moves=[];
    const clock={setTimeout(fn,ms){const job={fn,ms};jobs.add(job);return job;},clearTimeout(job){jobs.delete(job);}};
    const schedule=scheduler(new Map([[room.code,room]]),(_,type)=>moves.push(type),clock);
    const bot=room.players[0].bot;
    room.players[0]={[holder]:bot};
    step(s,0,bot,room.memory=[],assert.fail);
    schedule(room);
    const [expiry]=jobs;
    assert.equal(expiry.ms,25000);
    assert.ok(E.act(s,1,{type:'respondTrade',offerId:s.trade.id,accept:true}).ok);
    assert.equal(E.actor(s),0);
    schedule(room);
    schedule(room);
    expiry.fn();
    assert.ok(s.trade);
    assert.equal(jobs.size,1);
    const [job]=jobs;
    job.fn();
    assert.deepEqual(moves,['respondTrade']);
    assert.equal(s.trade,null);
    assert.equal(s.players[0].res.ore,3);
  }
});

test('all-bot scheduler queues the responder and then the offerer without delays',()=>{
  const room=table(), s=room.state, jobs=[];
  room.players[1].bot=room.players[0].bot;
  room.timedOffers=false;
  const clock={setTimeout(fn,ms){const job={fn,ms};jobs.push(job);return job;},clearTimeout:assert.fail};
  const schedule=scheduler(new Map([[room.code,room]]),r=>{if(s.trade)schedule(r)},clock);
  // The responder gains a spare card for a resource it can pay.
  s.players[1].res.ore=4;
  s.bank.ore-=3;
  assert.ok(E.act(s,0,{type:'offerTrade',give:{wood:2},get:{ore:1}}).ok);
  schedule(room);
  for (let i=0;i<2;i++){
    assert.equal(jobs.length,1);
    const job=jobs.shift();
    assert.equal(job.ms,0);
    job.fn();
  }
  assert.equal(s.trade,null);
  assert.equal(s.players[0].res.ore,3);
  assert.equal(s.players[1].res.wood,2);
});
