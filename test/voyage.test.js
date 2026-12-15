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
for(const mode of ['classic','cities','sea'])test(mode+' stack deals 36 unique ordered pairs, then refills privately',()=>{
  const s=table(mode),pairs=new Set();
  for(let i=0;i<37;i++){
    s.rolled=false;s.pending=null;
    for(const pl of s.players)pl.res=E.emptyRes();
    doMove(s,{type:'roll'});
    if(i<36)pairs.add(s.dice.join());
    const view=E.view(s,1);
    assert.equal(view.stack,undefined);
    assert.equal(view.stackLeft,35-i%36);
  }
  assert.equal(pairs.size,36);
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
