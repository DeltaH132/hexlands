const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function doMove(s,a,p=E.actor(s)){
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error+' '+JSON.stringify(a));
}
function table(mode='sea',map='horizon'){
  const s=E.createGame(['Red','Blue'],{mode,map,diceMode:'stack'});
  for(let i=0;i<4;i++){
    const v=E.legalSettlements(s,s.current,true).find(v=>!s.sea||s.board.vertices[v].edges.some(e=>{
      const {hexes}=s.board.edges[e];
      return !hexes.includes(s.sea.pirate)&&hexes.some(h=>s.board.hexes[h].res==='sea');
    }));
    doMove(s,{type:'setupSettlement',v});
    const ship=!!s.sea;
    doMove(s,{type:'setupRoad',ship,e:(ship?E.legalShips:E.legalRoads)(s,s.current)[0]});
  }
  return s;
}
for(const mode of ['classic','cities','sea'])test(mode+' reshuffles all 36 pairs immediately after each 18 draws',()=>{
  const s=table(mode),pairs=new Set();
  for(let i=0;i<37;i++){
    s.rolled=false;s.pending=null;
    for(const pl of s.players)pl.res=E.emptyRes();
    doMove(s,{type:'roll'});
    pairs.add(s.dice.join());
    const used=(i+1)%18;
    assert.equal(pairs.size,used||18);
    if(!used){
      pairs.clear();
      assert.equal(new Set(s.stack.map(d=>d.join())).size,36);
    }
    const view=E.view(s,1);
    assert.equal(view.stack,undefined);
    assert.equal(view.stackLeft,36-used);
    assert.equal(view.stats.resets,Math.floor((i+1)/18));
    assert.equal(view.stats.rolls,i+1);
    assert.equal(view.stats.totals.reduce((a,b)=>a+b),i+1);
    assert.deepEqual(view.stats,E.view(s,0).stats);
  }
  assert.equal(s.stats.lastReset,36);
});
for(const map of Object.keys(E.maps))test(map+' supports real crossings and first landings',()=>{
  const s=table('sea',map);
  assert.equal(s.players[0].pieces.ship,13);
  assert.equal(s.vpTarget,E.maps[map].target);
  const {hexes,vertices,edges}=s.board;
  assert.ok(Object.keys(s.buildings).every(v=>vertices[v].hexes.some(h=>h<19)));
  for(const h of hexes.filter(h=>h.island)){
    assert.ok(h.num&&h.island);
    assert.ok(h.verts.some(v=>vertices[v].hexes.some(i=>hexes[i].res==='sea')));
  }
  s.rolled=true;
  // Start at a coastal settlement and find an island using sea edges only.
  s.roads={};s.buildings={};s.sea.ships={};
  const fringe=vertices.flatMap((v,i)=>v.hexes.some(h=>h<19)?[[i,i,[]]]:[]);
  const seen=new Set(fringe.map(a=>a[0]));
  for(const [v,start,route] of fringe){
    if(route.length>=2&&vertices[v].hexes.some(h=>hexes[h].island)){
      s.buildings[start]={owner:0,type:'settlement'};
      Object.assign(s.players[0].res,{wood:10,sheep:10,brick:1,wheat:1});
      for(const e of route)doMove(s,{type:'buildRoad',ship:true,e});
      assert.equal(E.movable(s,0).length,0);
      doMove(s,{type:'buildSettlement',v});
      assert.equal(E.publicVP(s,0),2+E.maps[map].bonus);
      assert.equal(s.players[0].landings.length,1);
      return;
    }
    for(const e of vertices[v].edges){
      if(!edges[e].hexes.some(i=>hexes[i].res==='sea')||edges[e].hexes.includes(s.sea.pirate))continue;
      const next=edges[e].v.find(i=>i!==v);
      if(!seen.has(next)){seen.add(next);fringe.push([next,start,[...route,e]]);}
    }
  }
  assert.fail('Unreachable island');
});
test('only one open ship moves per turn and the pirate blocks theft targets from moving',()=>{
  const s=table();s.rolled=true;
  const from=E.movable(s,0)[0],e=E.legalShips(s,0,from)[0];
  doMove(s,{type:'moveShip',from,e});
  assert.deepEqual(E.movable(s,0),[]);
  assert.equal(s.roads[from],undefined);
  const enemy=Object.keys(s.sea.ships).find(k=>s.roads[k]===1);
  const h=s.board.edges[enemy].hexes.find(i=>s.board.hexes[i].res==='sea');
  s.players[1].res={...E.emptyRes(),wood:2};
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h});
  assert.equal(s.players[1].res.wood,1);
  s.turnNo++;
  assert.ok(!E.movable(s,1).includes(+enemy));
  assert.ok(!E.legalShips(s,1).some(e=>s.board.edges[e].hexes.includes(h)));
});
test('a road and ship require a building to count as one route',()=>{
  const s=table(),[a,b]=s.board.vertices[0].edges;
  s.roads={[a]:0,[b]:0};s.sea.ships={[a]:0};s.buildings={};
  assert.equal(E.roadLength(s,0),1);
  s.buildings[0]={owner:0,type:'settlement'};
  assert.equal(E.roadLength(s,0),2);
});
test('gold lets the city owner pick twice before play resumes',()=>{
  const s=table(),h=s.board.hexes.find(h=>h.res==='gold');
  s.buildings={[h.verts[0]]:{type:'city',owner:1}};
  s.players[1].res=E.emptyRes();
  s.stack=[[2,h.num-2]];
  doMove(s,{type:'roll'});
  assert.equal(E.actor(s),1);
  assert.equal(E.act(s,0,{type:'gold',r:'ore'}).ok,false);
  doMove(s,{type:'gold',r:'ore'});
  doMove(s,{type:'gold',r:'sheep'});
  assert.equal(E.actor(s),0);
  assert.equal(s.pending,null);
  assert.equal(E.sumRes(s.players[1].res),2);
});
test('trade events include terms and turn, while private draws stay private',()=>{
  const s=table('classic');s.rolled=true;
  Object.assign(s.players[0].res,{wood:3,ore:1,wheat:1,sheep:1});
  doMove(s,{type:'buyDev'});
  doMove(s,{type:'offerTrade',give:{wood:2},get:{brick:1}});
  const events=E.view(s,1).events;
  assert.equal(events.at(-1).turn,1);
  assert.equal(events.at(-1).seq,s.seq);
  assert.match(events.at(-1).msg,/offers.*wood.*brick/);
  assert.ok(!events.some(e=>e.msg.includes('You drew')));
});

test('Alchemy and rejected duplicate rolls do not consume stack cards',()=>{
  const s=table('cities');
  s.players[0].dev=['Alchemy'];
  const c=E.view(s,0).ck.choices.find(x=>x.card==='Alchemy');
  doMove(s,{type:'cities',seq:s.seq,id:c.id});
  assert.equal(E.act(s,0,{type:'roll'}).ok,false);
  assert.equal(s.stats.rolls,1);
  assert.equal(s.stats.draws,0);
  assert.equal(s.stack.length,36);
});
test('random dice track totals without stack resets',()=>{
  const s=table('classic');
  delete s.stack;
  doMove(s,{type:'roll'});
  assert.equal(s.stats.totals[s.dice[0]+s.dice[1]-2],1);
  assert.equal(s.stats.resets,0);
  assert.equal(E.view(s,1).stackLeft,undefined);
});

test('only Island Chase combines the expansions, with mainland setup for two to four',()=>{
  for(const [mode,map,target,sea,ck] of [
    ['classic','chase',10,false,false],['cities','chase',13,false,true],
    ['sea','horizon',12,true,false],['sea','isles',13,true,false],
    ['sea','passage',12,true,false],['sea','chase',16,true,true]
  ]){
    const s=E.createGame(['A','B'],{mode,map});
    assert.deepEqual([s.vpTarget,!!s.sea,!!s.ck],[target,sea,ck]);
  }
  for(const n of [2,3,4]){
    const s=E.createGame(['A','B','C','D'].slice(0,n),{mode:'sea',map:'chase'});
    assert.equal(s.board.ports.length,9);
    assert.equal(s.board.hexes.filter(h=>h.res==='gold').length,2);
    assert.equal(s.sea.pirate,E.pirateStart(s));
    assert.equal(s.board.hexes[s.sea.pirate].res,'sea');
    while(s.phase==='setup'){
      const sites=E.legalSettlements(s,s.current,true);
      assert.ok(sites.every(v=>s.board.vertices[v].hexes.some(i=>i<19)));
      doMove(s,{type:'setupSettlement',v:sites[0]});
      doMove(s,{type:'setupRoad',e:E.legalRoads(s,s.current)[0]});
    }
    for(const [p,pl] of s.players.entries()){
      assert.deepEqual(pl.landings,[]);
      assert.equal(E.publicVP(s,p),3);
      assert.equal(pl.pieces.ship,15);
    }
  }
});

test('two players can claim Ember independently, and a second settlement after restore adds only one',()=>{
  let s=table('sea','chase');
  const gold=s.board.hexes.find(h=>h.island===1&&h.res==='gold');
  s.rolled=true;
  for(const [i,p] of [0,0,1].entries()){
    s.current=p;
    const v=gold.verts[2*i],e=gold.edges[2*i];
    s.roads[e]=p;s.sea.ships[e]=0;
    Object.assign(s.players[p].res,{wood:1,brick:1,wheat:1,sheep:1});
    const before=E.publicVP(s,p);
    doMove(s,{type:'buildSettlement',v});
    assert.equal(E.publicVP(s,p)-before,i===1?1:3);
    assert.deepEqual(s.players[p].landings,[1]);
    s=E.upgrade(JSON.parse(JSON.stringify(s)));
  }
  assert.equal(s.log.filter(e=>e.msg.includes('settles Ember Isle +2')).length,2);
  s.players[1].defender=15-E.publicVP(s,1);
  assert.equal(E.publicVP(s,1),15);
  Object.assign(s.players[1].res,{ore:3,wheat:2});
  doMove(s,{type:'buildCity',v:gold.verts[4]});
  assert.equal(s.winner,1);
  assert.equal(E.publicVP(s,1),16);
});

test('gold gives basic resources only, resumes Aqueduct and survives a mid-pick save',()=>{
  let s=table('sea','chase');
  const h=s.board.hexes.find(h=>h.res==='gold');
  s.buildings={[h.verts[0]]:{owner:0,type:'city'},[h.verts[2]]:{owner:0,type:'settlement'}};
  for(const pl of s.players)pl.levels.Science=3;
  s.stack=[[4,h.num-4]];
  doMove(s,{type:'roll'});
  assert.deepEqual(s.sea.gold,[3,0]);
  assert.equal(E.act(s,0,{type:'gold',r:'paper'}).ok,false);
  for(const r of ['wood','sheep','ore']){
    s=E.upgrade(JSON.parse(JSON.stringify(s)));
    doMove(s,{type:'gold',r});
  }
  assert.match(s.pending.title,/Aqueduct/);
  assert.equal(E.actor(s),1);
  assert.equal(s.ck.queue.length,0);
});

test('first raid counts overseas cities and knights and unlocks the pirate',t=>{
  const s=table('sea','chase');
  t.mock.method(Math,'random',()=>0);
  s.stack=[[3,4],[3,4]];
  doMove(s,{type:'roll'});
  assert.equal(s.pending,null);
  const start=s.sea.pirate,robber=s.robber;
  assert.equal(s.board.hexes[start].res,'sea');
  assert.equal(E.act(s,0,{type:'moveRobber',h:start===20?21:20}).ok,false);
  s.rolled=false;s.ck.ship=6;
  const h=s.board.hexes.find(h=>h.island===1);
  s.buildings[h.verts[0]]={owner:0,type:'city'};
  s.ck.units[h.verts[2]]={owner:0,active:true,rank:3};
  doMove(s,{type:'roll'});
  assert.equal(s.ck.battle.attack,3);
  assert.equal(s.ck.battle.defense,3);
  assert.equal(s.players[0].defender,1);
  assert.equal(s.sea.pirate,start);
  assert.equal(s.robber,robber);
  const sea=s.board.hexes.findIndex((h,i)=>h.res==='sea'&&i!==s.sea.pirate);
  doMove(s,{type:'moveRobber',h:sea});
  assert.equal(s.sea.pirate,sea);
});

test('a knight pins its last ship and can chase only the adjacent pirate',()=>{
  const s=table('sea','chase');
  s.rolled=true;
  const e=E.movable(s,0)[0],edge=s.board.edges[e];
  const v=edge.v.find(x=>!s.buildings[x]);
  s.ck.units[v]={owner:0,rank:1,active:true};
  assert.ok(!E.movable(s,0).includes(e));
  s.ck.raids=1;
  s.sea.pirate=edge.hexes.find(i=>s.board.hexes[i].res==='sea');
  const order=E.view(s,0).ck.choices.find(c=>c.label==='Chase pirate');
  doMove(s,{type:'cities',seq:s.seq,id:order.id});
  assert.equal(E.act(s,0,{type:'moveRobber',h:s.robber===0?1:0}).ok,false);
  doMove(s,{type:'moveRobber',h:s.board.hexes.findIndex((h,i)=>h.res==='sea'&&i!==s.sea.pirate)});
  assert.equal(s.ck.units[v].active,false);
});

test('Diplomacy returns a ship and requires a ship replacement',()=>{
  const s=table('sea','chase');
  s.rolled=true;s.players[0].dev=['Diplomacy'];
  const order=E.view(s,0).ck.choices.find(c=>c.card==='Diplomacy'&&s.roads[c.target]===0);
  doMove(s,{type:'cities',seq:s.seq,id:order.id});
  assert.equal(s.sea.ships[order.target],undefined);
  assert.equal(s.players[0].pieces.ship,14);
  assert.equal(E.act(s,0,{type:'buildRoad',e:E.legalRoads(s,0)[0]}).ok,false);
  doMove(s,{type:'buildRoad',ship:true,e:order.target});
  assert.equal(s.players[0].pieces.ship,13);
  assert.equal(s.pending,null);
});
