// The Tides & Sails pirate and the bandit's start: sea start per map, robber-or-pirate choice,
// ship-owner theft, blocked ship edges, the Castles & Raiders freeze and old saves.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');

function doMove(s,a,p=E.actor(s)){
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error+' '+JSON.stringify(a));
}
const isSea=(s,h)=>s.board.hexes[h].res==='sea';
const dist=(a,b)=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r));
// Finish setup on the mainland with roads only, then hand the turn to seat 0 after its roll.
function playing(mode='sea',map='horizon',names=['Hatt','HUSS']){
  const s=E.createGame(names,{mode,map,diceMode:'stack'});
  while(s.phase==='setup'){
    doMove(s,{type:'setupSettlement',v:E.legalSettlements(s,s.current,true)[0]});
    doMove(s,{type:'setupRoad',e:E.legalRoads(s,s.current)[0]});
  }
  s.current=0;s.rolled=true;s.pending=null;
  for(const pl of s.players) pl.res=E.emptyRes();
  return s;
}
// A sea tile away from the pirate with no ships or buildings around it.
function quietSea(s){
  return s.board.hexes.findIndex((h,i)=>h.res==='sea'&&i!==s.sea.pirate&&
    !h.edges.some(e=>s.roads[e]!=null)&&!h.verts.some(v=>s.buildings[v]));
}
// The edge of sea tile h that touches land, so ships there can sail from a coast.
const coastEdges=(s,h)=>s.board.hexes[h].edges.filter(e=>s.board.edges[e].hexes.some(i=>!isSea(s,i)));

test('the pirate starts on its map\'s open-sea tile, away from every island',()=>{
  for(const map of Object.keys(E.maps)){
    const s=E.createGame(['A','B'],{mode:'sea',map});
    const h=s.board.hexes[s.sea.pirate];
    assert.equal(h.res,'sea',map);
    assert.deepEqual([h.q,h.r],E.maps[map].pirate,map);
    const islands=s.board.hexes.filter(t=>t.island);
    assert.ok(islands.every(t=>dist(h,t)>=2),map+' pirate starts next to an island');
  }
  assert.equal(E.createGame(['A','B'],{mode:'classic'}).sea,undefined);
});

test('the bandit starts on the desert in every mode and map',()=>{
  const games=[['classic'],['cities'],...Object.keys(E.maps).map(map=>['sea',map])];
  for(const [mode,map] of games) for(const n of [2,3,4]){
    const s=E.createGame(['A','B','C','D'].slice(0,n),{mode,map});
    assert.ok(s.robber>=0,mode+' '+map+' has no desert');
    assert.equal(s.board.hexes[s.robber].res,'desert',mode+' '+map);
  }
});

test('a seven lets the roller move either the bandit or the pirate',()=>{
  for(const piece of ['bandit','pirate']){
    const s=playing();s.rolled=false;
    s.stack=[[3,4]];
    doMove(s,{type:'roll'},0);
    assert.equal(s.pending.type,'robber');
    const legal=E.robberHexes(s);
    assert.ok(legal.some(h=>isSea(s,h))&&legal.some(h=>!isSea(s,h)));
    assert.ok(!legal.includes(s.robber)&&!legal.includes(s.sea.pirate));
    const robber=s.robber,pirate=s.sea.pirate;
    const h=piece==='pirate'?quietSea(s):legal.find(h=>!isSea(s,h)&&!s.board.hexes[h].verts.some(v=>s.buildings[v]));
    doMove(s,{type:'moveRobber',h},0);
    assert.equal(s.pending,null);
    assert.deepEqual([s.robber,s.sea.pirate],piece==='pirate'?[robber,h]:[h,pirate]);
    if(piece==='pirate') assert.match(s.log.at(-1).msg,/Hatt moves the pirate · no ship to rob there/);
  }
});

test('the pirate cannot stay put, cannot go on land, and the bandit cannot go to sea',()=>{
  const s=playing();
  s.pending={type:'robber',only:'pirate'};
  assert.ok(E.robberHexes(s).every(h=>isSea(s,h)));
  assert.equal(E.act(s,0,{type:'moveRobber',h:s.sea.pirate}).ok,false);
  assert.equal(E.act(s,0,{type:'moveRobber',h:s.robber===0?1:0}).ok,false);
  s.pending={type:'robber',only:'bandit'};
  assert.ok(E.robberHexes(s).every(h=>!isSea(s,h)));
  assert.equal(E.act(s,0,{type:'moveRobber',h:quietSea(s)}).ok,false);
});

test('a knight card can send the pirate instead of the bandit',()=>{
  const s=playing();s.rolled=false;
  s.players[0].dev=['knight'];
  doMove(s,{type:'playDev',card:'knight'},0);
  assert.equal(s.pending.type,'robber');
  const h=quietSea(s),robber=s.robber;
  doMove(s,{type:'moveRobber',h},0);
  assert.equal(s.sea.pirate,h);
  assert.equal(s.robber,robber);
});

test('the pirate robs only players with a ship on that sea tile',()=>{
  const s=playing('sea','horizon',['Hatt','HUSS','Kai']);
  const h=quietSea(s),[a,b]=coastEdges(s,h),land=s.board.hexes[h].verts.find(v=>s.board.vertices[v].hexes.some(i=>!isSea(s,i)));
  s.players[1].res={...E.emptyRes(),wood:1};
  s.players[2].res={...E.emptyRes(),ore:1};
  // Kai only has a settlement on the coast: the bandit could rob that, the pirate cannot.
  s.buildings[land]={owner:2,type:'settlement'};
  s.roads[a]=1;s.sea.ships[a]=0;
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h},0);
  assert.equal(s.pending,null);
  assert.deepEqual([s.players[0].res.wood,s.players[1].res.wood,s.players[2].res.ore],[1,0,1]);
  assert.ok(s.log.some(e=>!e.only&&e.msg==='Hatt moves the pirate and steals from HUSS.'));
  assert.ok(s.log.some(e=>e.only?.includes(0)&&/stole 1 wood from HUSS/.test(e.msg)));
  // Two ship owners: the roller picks one.
  const g=quietSea(s),[c,d]=coastEdges(s,g);
  s.roads[c]=1;s.sea.ships[c]=0;s.roads[d]=2;s.sea.ships[d]=0;
  s.players[1].res={...E.emptyRes(),wood:1};
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h:g},0);
  assert.deepEqual(s.pending,{type:'steal',cands:[1,2],after:null,pirate:true});
  assert.equal(E.act(s,0,{type:'steal',target:0}).ok,false);
  doMove(s,{type:'steal',target:2},0);
  assert.equal(s.players[0].res.ore,1);
  assert.equal(s.pending,null);
  void b;
});

test('nobody may build or move a ship on the pirate\'s edges',()=>{
  const s=playing();
  const h=quietSea(s),[a,b]=coastEdges(s,h);
  const v=s.board.edges[a].v.find(x=>s.board.vertices[x].hexes.some(i=>!isSea(s,i)));
  s.buildings[v]={owner:0,type:'settlement'};
  s.players[0].res={...E.emptyRes(),wood:3,sheep:3};
  const free=E.legalShips(s,0);
  assert.ok(free.includes(a),'the coast edge is buildable before the pirate arrives');
  s.sea.pirate=h;
  assert.ok(!E.legalShips(s,0).some(e=>s.board.edges[e].hexes.includes(h)));
  assert.equal(E.act(s,0,{type:'buildRoad',ship:true,e:a}).ok,false);
  // A ship already there is stuck while the pirate stays.
  s.roads[a]=0;s.sea.ships[a]=0;s.turnNo=5;
  delete s.buildings[v];
  const elsewhere=s.board.edges.findIndex((edge,i)=>i!==a&&!edge.hexes.includes(h)&&edge.hexes.some(j=>isSea(s,j)));
  assert.ok(!E.movable(s,0).includes(a));
  assert.equal(E.act(s,0,{type:'moveShip',from:a,e:elsewhere}).ok,false);
  // Roads and production are untouched: a land road next to the pirate is still legal.
  assert.ok(E.legalRoads(s,0).every(e=>s.board.edges[e].hexes.some(i=>!isSea(s,i))));
  void b;
});

test('Castles & Raiders: the bandit waits on the desert until the first raid, but sevens still discard',t=>{
  t.mock.method(Math,'random',()=>0);
  const s=playing('cities');s.rolled=false;
  const desert=s.robber;
  assert.equal(s.board.hexes[desert].res,'desert');
  s.players[0].res={...E.emptyRes(),wood:9};
  s.stack=[[3,4]];
  s.ck.ship=0;
  doMove(s,{type:'roll'},0);
  assert.equal(s.pending?.type,'discard');
  doMove(s,{type:'discard',res:{wood:4}},0);
  assert.equal(s.pending,null);
  assert.equal(s.robber,desert);
  s.pending={type:'robber'};
  assert.deepEqual(E.robberHexes(s),[]);
  assert.equal(E.act(s,0,{type:'moveRobber',h:desert===0?1:0}).ok,false);
  s.ck.raids=1;
  assert.ok(E.robberHexes(s).length>0);
  doMove(s,{type:'moveRobber',h:desert===0?1:0},0);
  assert.equal(s.robber,desert===0?1:0);
});

test('Island Chase: bandit on the desert and pirate at sea from the start, both frozen until the first raid',()=>{
  const s=E.createGame(['A','B'],{mode:'sea',map:'chase'});
  assert.equal(s.board.hexes[s.robber].res,'desert');
  assert.equal(s.sea.pirate,E.pirateStart(s));
  const v=E.view(s,0);
  assert.equal(v.robber,s.robber);
  assert.equal(v.sea.pirate,s.sea.pirate);
  s.phase='main';s.pending={type:'robber',only:'pirate'};
  assert.deepEqual(E.robberHexes(s),[]);
  const sea=s.board.hexes.findIndex((h,i)=>h.res==='sea'&&i!==s.sea.pirate);
  assert.equal(E.act(s,s.current,{type:'moveRobber',h:sea}).ok,false);
  s.ck.raids=1;
  doMove(s,{type:'moveRobber',h:sea},s.current);
  assert.equal(s.sea.pirate,sea);
});

test('restored saves: a missing pirate returns only during setup, and the bandit never moves',()=>{
  const restore=s=>E.upgrade(JSON.parse(JSON.stringify(s)));
  // Island Chase saved in setup by the old code (pirate off the board).
  const setup=E.createGame(['A','B'],{mode:'sea',map:'chase'});
  setup.sea.pirate=null;
  const a=restore(setup);
  assert.equal(a.sea.pirate,E.pirateStart(a));
  // Saved mid-game before the first raid: stays off the board, still playable, joins at the raid.
  const mid=playing('sea','chase');
  mid.sea.pirate=null;
  const robber=mid.robber=mid.board.hexes.findIndex((h,i)=>h.res!=='sea'&&h.res!=='desert');
  const b=restore(mid);
  assert.equal(b.sea.pirate,null);
  assert.equal(b.robber,robber);
  assert.ok(Array.isArray(E.legalShips(b,0)));
  b.rolled=false;b.ck.ship=6;b.stack=[[1,2]];
  const real=Math.random;Math.random=()=>0;
  try{doMove(b,{type:'roll'},0);}finally{Math.random=real;}
  assert.equal(b.ck.raids,1);
  assert.equal(b.sea.pirate,E.pirateStart(b));
  // A Tides & Sails game that already had a pirate keeps it where it was.
  const old=playing('sea','isles');
  old.sea.pirate=old.board.hexes.findIndex(h=>h.res==='sea');
  const c=restore(old);
  assert.equal(c.sea.pirate,old.sea.pirate);
  assert.equal(c.robber,old.robber);
  // A classic save has no sea and its bandit is untouched.
  const classic=playing('classic');classic.robber=3;
  assert.equal(restore(classic).robber,3);
});
