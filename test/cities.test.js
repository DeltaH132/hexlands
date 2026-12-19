const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function play(s,a,p=E.actor(s)) {
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error);
}
function game() {
  const s=E.createGame(['Red','Blue'],{mode:'cities'});
  for(let i=0;i<4;i++) {
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  return s;
}
function choose(s,label,card=null) {
  const c=E.view(s,E.actor(s)).ck.choices.find(c=>c.label===label && c.card===card);
  assert.ok(c,label);
  play(s,{type:'cities',seq:s.seq,id:c.id});
  return c.target;
}
function roll(s,white,red,event) {
  const rand=Math.random, values=[white,red,event];
  try {
    Math.random=()=>(values.shift()-.5)/6;
    play(s,{type:'roll'});
  } finally {Math.random=rand;}
}
function city(s,p) {
  return Object.keys(s.buildings).find(v=>s.buildings[v].owner===p&&s.buildings[v].type==='city');
}
test('opt-in setup, separate decks, private hands and no development purchases',()=>{
  assert.equal(E.createGame(['A','B']).vpTarget,10);
  const s=game();
  assert.equal(s.vpTarget,13);
  assert.deepEqual(E.view(s,0).ck.sizes,[18,18,18]);
  assert.equal(E.view(s,1).ck.decks,undefined);
  for(const p of [0,1]) {
    assert.ok(city(s,p));
    assert.equal(E.view(s,p).players[p].vp,3);
  }
  s.players[0].levels.Science=1;
  s.ck.decks.Science.push('Smithing');
  roll(s,3,2,4);
  assert.deepEqual(s.players[0].dev,['Smithing']);
  assert.equal(E.view(s,1).players[0].dev,null);
  assert.ok(!E.view(s,1).log.join('').includes('Smithing'));
  assert.equal(E.act(s,0,{type:'buyDev'}).ok,false);
});
test('forest cities produce wood plus paper',()=>{
  const s=game(),v=city(s,0);
  for(const h of s.board.hexes) h.num=8;
  const i=s.board.vertices[v].hexes[0];
  s.robber=(i+1)%19;
  Object.assign(s.board.hexes[i],{res:'wood',num:4});
  s.buildings={[v]:s.buildings[v]};
  const r=s.players[0].res, initial=r.wood;
  roll(s,2,2,1);
  assert.equal(r.paper,1);
  assert.equal(r.wood,initial+1);
  assert.equal(s.bank.paper,11);
});
test('knight activation, stale orders, defense and deactivation',()=>{
  const s=game();
  Object.assign(s.players[0].res,{ore:2,sheep:2,wheat:1});
  s.rolled=true;
  const v=choose(s,'Recruit');
  assert.equal(E.act(s,0,{type:'cities',seq:s.seq-1,id:0}).ok,false);
  choose(s,'Activate');choose(s,'Promote');
  assert.equal(E.view(s,0).players[0].knights,2);
  assert.ok(!E.view(s,0).ck.choices.some(c=>c.label==='Move'));
  s.rolled=false;s.ck.ship=6;
  roll(s,2,2,1);
  assert.equal(s.players[0].defender,1);
  assert.equal(s.ck.ship,0);
  assert.equal(s.ck.units[v].active,false);
});
test('tied defense queues private deck choices before production',()=>{
  const s=game();s.ck.ship=6;
  s.ck.units={1:{owner:0,active:true,rank:1},2:{owner:1,active:true,rank:1}};
  roll(s,1,2,3);
  assert.equal(E.actor(s),0);
  assert.deepEqual(E.view(s,1).ck.choices,[]);
  choose(s,'Trade');
  assert.equal(E.actor(s),1);
  choose(s,'Trade');
  assert.equal(s.pending,null);
  assert.equal(s.ck.decks.Trade.length,16);
});
test('raids protect a metropolis and remove walls on downgrade',()=>{
  const s=game();s.ck.ship=6;
  s.buildings[city(s,0)].metro='Trade';
  s.buildings[city(s,1)].wall=true;
  roll(s,3,3,2);
  assert.equal(E.actor(s),1);
  const v=choose(s,'Downgrade city');
  assert.equal(s.buildings[v].type,'settlement');
  assert.equal(E.view(s,1).players[1].safe,7);
  assert.ok(city(s,0));
  assert.equal(s.pending,null);
});
test('walls raise the safe hand and early sevens require discards only',()=>{
  const s=game();
  for(const pl of s.players) pl.res={...E.emptyRes(),coin:8};
  s.buildings[city(s,0)].wall=true;
  roll(s,3,4,1);
  assert.deepEqual(s.pending.need,{1:4});
  play(s,{type:'discard',res:{coin:4}});
  assert.equal(s.pending,null);
});
test('level four awards metropolis, level five transfers it and wins at 13',()=>{
  const s=game();s.rolled=true;
  for(const pl of s.players){pl.levels.Trade=3;pl.res.cloth=9;}
  choose(s,'Trade · level 4');
  assert.equal(E.view(s,0).players[0].vp,5);
  play(s,{type:'endTurn'});s.rolled=true;
  choose(s,'Trade · level 4');
  assert.equal(s.buildings[city(s,0)].metro,'Trade');
  s.players[1].defender=8;
  choose(s,'Trade · level 5');
  assert.equal(s.buildings[city(s,0)].metro,undefined);
  assert.equal(s.winner,1);
});
test('Alchemy rolls once, free engineering recycles, progress limit enforced',()=>{
  const s=game();s.players[0].dev=['Alchemy','Engineering','Merchant','Mining','Smithing','Medicine'];
  choose(s,'Red 2 · White 2','Alchemy');
  assert.deepEqual(s.dice,[2,2]);
  assert.equal(E.act(s,0,{type:'endTurn'}).ok,false);
  choose(s,'Build wall','Engineering');
  assert.equal(s.ck.decks.Science[0],'Engineering');
  play(s,{type:'endTurn'});
});
test('a city downgraded without a spare settlement can still be restored',()=>{
  const s=game(),pl=s.players[0];
  pl.pieces.city=pl.pieces.settlement=0;
  s.ck.ship=6;
  roll(s,2,2,1);
  const v=choose(s,'Downgrade city');
  choose(s,'Downgrade city');
  assert.ok(s.buildings[v].fallen);
  Object.assign(pl.res,{wheat:2,ore:3});
  play(s,{type:'buildCity',v});
  assert.equal(pl.pieces.city,0);
  assert.equal(pl.pieces.settlement,0);
  assert.equal(s.buildings[v].type,'city');
});
test('view lists each army with active and inactive knights for every seat',()=>{
  const s=game();
  s.ck.units={3:{owner:0,rank:1,active:false},5:{owner:0,rank:3,active:true},7:{owner:0,rank:2,active:false},9:{owner:1,rank:2,active:true}};
  for(const seat of [0,1]) {
    const [a,b]=E.view(s,seat).players;
    assert.deepEqual(a.army,[{v:5,rank:3,active:true},{v:7,rank:2,active:false},{v:3,rank:1,active:false}]);
    assert.equal(a.idle,2);
    assert.equal(a.knights,3);
    assert.deepEqual(b.army,[{v:9,rank:2,active:true}]);
    assert.equal(b.idle,0);
  }
});
test('knight popover data: Activate targets that knight only after the roll and with wheat',()=>{
  const s=game();
  s.ck.units={4:{owner:0,rank:1,active:false},6:{owner:0,rank:2,active:true}};
  const activate=()=>E.view(s,0).ck.choices.filter(c=>c.label==='Activate');
  s.players[0].res.wheat=1;
  assert.equal(activate().length,0,'not before the roll');
  s.rolled=true;
  assert.deepEqual(activate().map(c=>c.target),[4],'only the inactive knight');
  s.players[0].res.wheat=0;
  assert.equal(activate().length,0,'not without wheat');
  s.players[0].res.wheat=1;
  play(s,{type:'cities',seq:s.seq,id:activate()[0].id});
  const army=E.view(s,0).players[0].army;
  assert.ok(army.every(k=>k.active));
  assert.equal(E.view(s,0).players[0].idle,0);
  assert.equal(s.players[0].res.wheat,0);
});

test('discard validates the entire selection before moving any cards',()=>{
  const s=game(), p=s.current, hand=s.players[p].res;
  Object.assign(hand,E.emptyRes(),{wood:5,coin:2,cloth:1});
  s.pending={type:'discard',need:{[p]:4}};
  const before=structuredClone(s);
  for(const res of [{wood:3},{wood:5},{wood:1,coin:3},{wood:4,ore:-1},{wood:4.5},{wood:4,fake:1}]) {
    assert.equal(E.act(s,p,{type:'discard',res}).ok,false);
    assert.deepEqual(s,before);
  }
  play(s,{type:'discard',res:{wood:1,coin:2,cloth:1}});
  assert.deepEqual(hand,{...E.emptyRes(),wood:4});
  assert.equal(s.bank.coin,before.bank.coin+2);
  assert.equal(s.pending,null);
});
