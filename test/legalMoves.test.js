const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const RoutePick=require('../public/route');
const M=require('../public/moves');

function setupGame(opts={}){
  const s=E.createGame(['Sol','River'],{first:0,...opts});
  return s;
}
// Finish the opening with the first legal spots.
function finishSetup(s){
  while(s.phase==='setup'){
    const p=s.current, v=E.view(s,p);
    const T=M.targets(v,p,{},E,RoutePick);
    const a=T.kind==='setupSettlement'?{type:'setupSettlement',v:T.v[0]}:{type:'setupRoad',e:T.e[0],ship:false};
    assert.ok(E.act(s,p,a).ok);
  }
}

test('setup targets come from the engine and carry stable ids and corner labels',()=>{
  const s=setupGame();
  const v=E.view(s,0);
  const T=M.targets(v,0,{},E,RoutePick);
  assert.equal(T.kind,'setupSettlement');
  assert.deepEqual(T.v,E.legalSettlements(v,0,true));
  const options=M.options(v,0,T);
  assert.equal(options.length,T.v.length);
  assert.deepEqual(options.map(o=>o.id),T.v.map(i=>'v'+i));
  for(const o of options){
    assert.match(o.label,/^Corner C[0-9]+ — (between|by) .+, free$/);
    assert.equal(o.verb,'Place settlement');
  }
  // A harbour corner names its trade.
  const port=v.board.vertices.findIndex(x=>x.port);
  assert.match(M.vertexLabel(v,port,{}),/harbour (\w+ 2:1|3:1)/);
  // Nobody else's seat sees targets on my turn.
  assert.equal(M.targets(E.view(s,1),1,{},E,RoutePick).kind,null);
});

test('detailed labels add pips, odds, cost and gain',()=>{
  const s=setupGame();
  const v=E.view(s,0);
  const T=M.targets(v,0,{},E,RoutePick);
  const [o]=M.options(v,0,T,{detail:true}).filter(o=>/\d+ \(\d pips?, \d+%\)/.test(o.label));
  assert.ok(o,'a corner beside a numbered tile');
  assert.match(o.detail,/^Free\. Worth 1 point\. Produces .+ pips in total$/);
  assert.equal(M.odds(6),14);
  assert.equal(M.odds(2),3);
});

test('road, city and robber targets follow the turn, with steal choices from public counts',()=>{
  const s=setupGame();
  finishSetup(s);
  Object.assign(s,{current:0,rolled:true});
  s.players[0].res={...s.players[0].res,wood:5,brick:5,wheat:5,ore:5,sheep:5};
  let v=E.view(s,0);
  let T=M.targets(v,0,{build:'road'},E,RoutePick);
  assert.equal(T.kind,'buildRoad');
  assert.deepEqual(T.e,E.legalRoads(v,0));
  const road=M.options(v,0,T,{detail:true})[0];
  assert.match(road.label,/^Edge E[0-9]+ — (between|beside) /);
  assert.match(road.detail,/Costs 1 Wood and 1 Brick/);
  T=M.targets(v,0,{build:'city'},E,RoutePick);
  assert.equal(T.kind,'buildCity');
  assert.match(M.options(v,0,T)[0].label,/yours settlement$/);
  assert.match(M.options(v,0,T,{detail:true})[0].detail,/^Costs 2 Wheat and 3 Ore/);
  // Robber: every legal tile, labelled with what it blocks and who could lose a card.
  s.pending={type:'robber'};
  s.players[1].res={wood:3,brick:0,sheep:0,wheat:0,ore:0};
  v=E.view(s,0);
  T=M.targets(v,0,{},E,RoutePick);
  assert.equal(T.kind,'moveRobber');
  assert.deepEqual(T.h,E.robberHexes(v));
  const robbed=M.options(v,0,T,{detail:true}).find(o=>/Steal from River \(3 cards\)/.test(o.detail));
  assert.ok(robbed,'a tile next to River offers the steal');
  assert.match(robbed.text,/^Move here: Tile /);
  s.pending={type:'steal',cands:[1]};
  v=E.view(s,0);
  const steal=M.options(v,0,M.targets(v,0,{},E,RoutePick)).find(o=>o.type==='p');
  assert.equal(steal.text,'Steal from River, 3 cards');
});

test('labels never reveal another seat’s hand',()=>{
  const s=setupGame();
  finishSetup(s);
  s.players[1].res={wood:2,brick:0,sheep:0,wheat:4,ore:1};
  Object.assign(s,{current:0,rolled:true,pending:{type:'robber'}});
  const v=E.view(s,0);
  const T=M.targets(v,0,{},E,RoutePick);
  const text=JSON.stringify([M.options(v,0,T,{detail:true}),M.describe(v,0,{options:M.options(v,0,T)})]);
  assert.doesNotMatch(text,/4 Wheat|2 Wood|wheat: ?4/i);
  assert.match(text,/River: \d+ of 10 points, 7 cards/);
});

test('describe groups tiles by terrain and lists every legal spot once',()=>{
  const s=setupGame();
  const v=E.view(s,0);
  const T=M.targets(v,0,{},E,RoutePick);
  const options=M.options(v,0,T);
  const d=M.describe(v,0,{options});
  assert.match(d.lines[0],/^Your turn, setup round\./);
  const tiles=d.groups.flatMap(g=>g.tiles);
  assert.equal(tiles.length,v.board.hexes.filter(h=>h.res!=='sea').length);
  const listed=tiles.flatMap(t=>t.spots).map(o=>o.id).sort();
  assert.deepEqual(listed,options.map(o=>o.id).sort());
  assert.equal(d.ports.length,v.board.ports.length);
});

test('sea maps offer ships on coasts and label them as ship routes',()=>{
  const s=setupGame({mode:'sea',map:'horizon'});
  assert.ok(E.act(s,0,{type:'setupSettlement',v:M.targets(E.view(s,0),0,{},E,RoutePick).v.find(v=>{
    const t=E.view(s,0);return t.board.vertices[v].hexes.some(h=>t.board.hexes[h].res==='sea');
  })}).ok);
  const v=E.view(s,0);
  const T=M.targets(v,0,{},E,RoutePick);
  assert.equal(T.kind,'setupRoad');
  const options=M.options(v,0,T,{seaShip:true});
  if(T.route.ships.length) assert.ok(options.some(o=>o.ship&&o.verb==='Place ship'&&/^Ship route/.test(o.label)));
  assert.equal(options.length,T.e.length);
});

test('board locations have unique stable labels in either detail mode',()=>{
  const view=E.view(setupGame(),0);
  for(const [items,label,prefix] of [[view.board.vertices,M.vertexLabel,'C'],
    [view.board.edges,M.edgeLabel,'E'],[view.board.hexes,M.hexLabel,'T']]){
    for(const detail of [false,true]){
      const labels=items.map((_,i)=>label(view,i,{detail}));
      assert.equal(new Set(labels).size,items.length);
      labels.forEach((text,i)=>assert.ok(text.includes(' '+prefix+(i+1)+' — ')));
    }
  }
});
