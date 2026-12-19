const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const createCities=require('../public/cities.js');
const R=createCities.rules;
function play(s,a,p=E.actor(s)) {
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error);
}
function game(names=['Red','Blue']) {
  const s=E.createGame(names,{mode:'cities'});
  while(s.phase==='setup') {
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  return s;
}
function roll(s,white,red,event) {
  const rand=Math.random, values=[white,red,event];
  try {
    Math.random=()=>(values.shift()-.5)/6;
    play(s,{type:'roll'});
  } finally {Math.random=rand;}
}
const cityOf=(s,p)=>Object.keys(s.buildings).find(v=>s.buildings[v].owner===p&&s.buildings[v].type==='city');
const improve=(s,k)=>E.view(s,s.current).ck.choices.find(c=>c.group==='Cities'&&c.label.startsWith(k+' ·'));

test('rulebook data lists five levels per track with costs, draws and unlocks',()=>{
  assert.deepEqual(R.book.map(t=>[t.track,t.good]),[['Science','paper'],['Trade','cloth'],['Politics','coin']]);
  for(const t of R.book) {
    assert.deepEqual(t.levels.map(l=>l.cost),[1,2,3,4,5]);
    assert.deepEqual(t.levels.map(l=>l.drawUpTo),[2,3,4,5,6]);
    assert.equal(t.levels[2].tag,t.perk.name);
    assert.equal(t.levels[3].tag,'Metropolis');
    assert.deepEqual(t.levels.map(l=>l.unlocks.length),[0,0,1,1,1]);
  }
  assert.equal(R.perks.Trade.name,'Commodities 2:1');
  assert.equal(R.drawUpTo(0),0);
});

test('the paid improvement costs match the rulebook and need a city',()=>{
  const s=game();
  roll(s,4,2,1);
  const p=s.current, pl=s.players[p];
  pl.res.paper=0;
  assert.equal(improve(s,'Science'),undefined);
  pl.res.paper=1;
  const c=improve(s,'Science');
  assert.equal(c.detail,R.cost(1)+' paper');
  play(s,{type:'cities',seq:s.seq,id:c.id});
  assert.equal(pl.levels.Science,1);
  assert.equal(pl.res.paper,0);
  const st=E.view(s,p).ck.status[p].levels[0];
  assert.equal(st.level,1);
  assert.equal(st.drawUpTo,2);
  assert.equal(st.next.level,2);
  assert.equal(st.next.cost,R.cost(2));
  // Without a city the next step is blocked, and the engine offers no improvement.
  for(const v of Object.keys(s.buildings)) if(s.buildings[v].owner===p) s.buildings[v].type='settlement';
  pl.res.paper=5;
  assert.equal(improve(s,'Science'),undefined);
  assert.equal(E.view(s,p).ck.status[p].levels[0].next.blocked,'city');
});

test('status shows every seat publicly and only the viewer gets the next step',()=>{
  const s=game(['A','B','C']);
  s.players[1].levels={Science:3,Trade:5,Politics:0};
  s.buildings[cityOf(s,1)].metro='Trade';
  s.players[0].res.cloth=9;
  const v=E.view(s,0);
  assert.equal(v.ck.status.length,3);
  const b=v.ck.status[1].levels;
  assert.deepEqual(b.map(t=>t.level),[3,5,0]);
  assert.deepEqual(b.map(t=>t.perk),[true,true,false]);
  assert.deepEqual(b.map(t=>t.metropolis),[false,true,false]);
  assert.equal(b[0].next,undefined);
  assert.equal(v.ck.status[0].levels[1].next.have,9);
  assert.equal(E.view(s,1).ck.status[1].levels[1].next.level,null);
  assert.equal(JSON.stringify(E.view(s,1).ck.status[0]).includes('have'),false);
});

test('metropolis outlook follows the engine rule for level 4 and 5',()=>{
  const s=game();
  const [a,b]=[0,1];
  s.players[a].levels.Politics=3;
  assert.equal(E.view(s,a).ck.status[a].levels[2].next.metropolis,'claim');
  s.players[b].levels.Politics=4;
  s.buildings[cityOf(s,b)].metro='Politics';
  assert.equal(E.view(s,a).ck.status[a].levels[2].next.metropolis,'held');
  s.players[a].levels.Politics=4;
  assert.equal(E.view(s,a).ck.status[a].levels[2].next.metropolis,'take');
  delete s.buildings[cityOf(s,b)].metro;
  s.players[a].levels.Politics=3;
  assert.equal(E.view(s,a).ck.status[a].levels[2].next.metropolis,'tied');
});

test('level 3 abilities, draws and commodity rates come from the shared rules',()=>{
  const s=game();
  roll(s,4,2,1);
  const p=s.current, pl=s.players[p];
  assert.equal(E.tradeRatio(s,p,'paper'),R.commodityRates.bank);
  pl.levels.Trade=R.PERK-1;
  assert.equal(E.tradeRatio(s,p,'cloth'),R.commodityRates.bank);
  pl.levels.Trade=R.PERK;
  for(const r of E.GOODS) assert.equal(E.tradeRatio(s,p,r),R.commodityRates.trade);
  assert.equal(E.tradeRatio(s,p,'wood')<=R.commodityRates.bank,true);
  pl.levels.Trade=0;
  // A generic harbour gives 3:1 for commodities.
  const port=Object.keys(s.board.vertices).find(v=>s.board.vertices[v].port?.type==='any'&&!s.buildings[v]);
  s.buildings[port]={owner:p,type:'settlement'};
  assert.equal(E.tradeRatio(s,p,'coin'),R.commodityRates.harbor);
  delete s.buildings[port];
  // Science gate: level n draws on a red die up to n+1.
  const q=s.current;
  s.players[q].levels.Science=2;
  const before=s.players[q].dev.length+s.players[q].points.length;
  s.rolled=false; roll(s,2,3,4);
  assert.equal(s.ck.event,'Science');
  assert.equal(s.players[q].dev.length+s.players[q].points.length,before+1);
});

const hoists=s=>E.view(s,s.current).ck.choices.filter(c=>c.card==='Crane');

test('Hoist offers every first district for free with no commodities and is spent once',()=>{
  const s=game(),pl=s.players[s.current];
  s.rolled=true;
  pl.dev=['Crane'];
  for(const r of Object.values(R.tracks)) pl.res[r]=0;
  const options=hoists(s);
  assert.deepEqual(options.map(c=>c.label),R.book.map(t=>t.track+' · level 1'));
  assert.ok(options.every(c=>c.detail==='Free'));
  const bank={...s.bank};
  play(s,{type:'cities',seq:s.seq,id:options[0].id});
  assert.equal(pl.levels.Science,1);
  assert.equal(pl.res.paper,0);
  assert.deepEqual(s.bank,bank);
  assert.deepEqual(pl.dev,[]);
  assert.deepEqual(hoists(s),[]);
});

test('two Hoists cannot stack and level three costs two cloth with one Hoist',()=>{
  const s=game(),pl=s.players[s.current];
  s.rolled=true;
  pl.dev=['Crane','Crane'];
  pl.levels.Trade=2;
  pl.res.cloth=1;
  const trade=()=>hoists(s).find(c=>c.label==='Trade · level 3');
  assert.equal(trade(),undefined);
  pl.res.cloth=2;
  assert.equal(trade().detail,'2 cloth');
  play(s,{type:'cities',seq:s.seq,id:trade().id});
  assert.equal(pl.levels.Trade,3);
  assert.equal(pl.res.cloth,0);
  assert.deepEqual(pl.dev,['Crane']);
});

test('Hoist respects the city requirement, level cap and vacant metropolis site',()=>{
  const s=game(),pl=s.players[s.current],city=s.buildings[cityOf(s,s.current)];
  s.rolled=true;
  pl.dev=['Crane'];
  city.type='settlement';
  assert.deepEqual(hoists(s),[]);
  city.type='city';
  pl.levels.Science=pl.levels.Trade=R.MAX;
  pl.res.paper=pl.res.cloth=5;
  pl.levels.Politics=3;
  pl.res.coin=3;
  city.metro='Trade';
  assert.deepEqual(hoists(s),[]);
  delete city.metro;
  const options=hoists(s);
  assert.equal(options.length,1);
  play(s,{type:'cities',seq:s.seq,id:options[0].id});
  assert.equal(city.metro,'Politics');
  assert.equal(pl.res.coin,0);
});
