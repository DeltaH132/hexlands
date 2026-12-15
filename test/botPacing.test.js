const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../shared/engine');
const {scheduler, delays, delayFor} = require('../shared/ai/scheduler');
const {names, botName} = require('../shared/ai/names');

function table() {
  const bot={personality:'builder',difficulty:'normal'};
  const room={code:'TEST',mode:'classic',players:[{}, {bot}, {bot}],
    state:E.createGame(['Human','Bolt','Rivet'],{first:1})};
  const queue=[], moves=[];
  const clock={
    setTimeout(run,ms) { const job={run,ms}; queue.push(job); return job; },
    clearTimeout(job) { queue.splice(queue.indexOf(job),1); },
  };
  const schedule=scheduler(new Map([[room.code,room]]),(r,type)=>{
    moves.push(type);
    schedule(r,type);
  },clock);
  return {room,queue,moves,schedule};
}

test('one placement per deadline through duplicate broadcasts, stopping at human setup',()=>{
  const {room,queue,moves,schedule}=table();
  for (let i=0;i<4;i++) {
    schedule(room);
    const job=queue[0];
    schedule(room);
    assert.equal(queue.length,1);
    assert.equal(queue.shift(),job);
    assert.equal(job.ms,delays.setup);
    job.run();
    assert.equal(moves.length,i+1);
  }
  assert.deepEqual(moves,['setupSettlement','setupRoad','setupSettlement','setupRoad']);
  assert.equal(queue.length,0);
  assert.equal(E.actor(room.state),0);
});

test('roll result gets its own deadline, all-bot simulation has no delay',()=>{
  const {room,queue,schedule}=table();
  Object.assign(room.state,{phase:'main',current:1,rolled:false});
  schedule(room);
  assert.equal(queue[0].ms,delays.beforeRoll);
  queue.shift().run();
  assert.ok(room.state.rolled);
  assert.equal(queue[0].ms,delays.afterRoll);
  room.players[0].bot=room.players[1].bot;
  for(const action of ['roll','buildRoad','endTurn']) assert.equal(delayFor(room,action),0);
});

test('discard waits for the human before a bot can move the bandit',()=>{
  const {room,queue,schedule}=table();
  Object.assign(room.state,{phase:'main',current:1,rolled:true,pending:{type:'discard',need:{0:4,2:4}}});
  for (const i of [0,2]) room.state.players[i].res.ore=8;
  schedule(room);
  queue.shift().run();
  assert.deepEqual(room.state.pending.need,{0:4});
  assert.equal(queue.length,0);
  assert.ok(E.act(room.state,0,{type:'discard',res:{ore:4}}).ok);
  schedule(room);
  assert.equal(room.state.pending.type,'robber');
  assert.equal(queue[0].ms,delays.action);
});

test('robot names avoid other seats case-insensitively and fall back to free numbers',()=>{
  const players=[];
  for(let i=0;i<names.length;i++) {
    const name=botName(players);
    assert.ok(names.includes(name));
    players.push({name:name.toLowerCase()});
  }
  assert.equal(new Set(players.map(p=>p.name)).size,names.length);
  assert.equal(botName([...players,{name:'Bot 1'}]),'Bot 2');
});

test('withdrawing a human offer cancels the pending bot response',()=>{
  const {room,queue,schedule}=table();
  Object.assign(room.state,{phase:'main',current:0,rolled:true});
  room.state.players[0].res.wood=1;
  assert.ok(E.act(room.state,0,{type:'offerTrade',give:{wood:1},get:{ore:1}}).ok);
  schedule(room);
  assert.equal(queue.length,1);
  assert.ok(E.act(room.state,0,{type:'cancelTrade',offerId:room.state.trade.id}).ok);
  schedule(room);
  assert.equal(queue.length,0);
});
