const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const game=(opts=E.lobbyMaps.duel)=>Object.assign(E.createGame(['A','B'],opts),{phase:'main',turnNo:1});

test('Duel Isle shuffles preserve the trimmed coast, ports, resources and production',()=>{
  assert.throws(()=>E.createGame(['A','B','C'],E.lobbyMaps.duel),/two players/);
  for(let i=0;i<300;i++){
    const {board:{hexes,ports,edges},robber}=game();
    assert.equal(hexes.length,14);
    assert.ok(hexes.every(h=>2*h.q+h.r<2 || (h.q===1 && h.r===0)));
    assert.equal(hexes[robber].res,'desert');
    assert.equal(ports.length,7);
    assert.equal(new Set(ports.flatMap(p=>edges[p.edge].v)).size,14);
    assert.ok(ports.every(p=>edges[p.edge].hexes.length===1));
    assert.ok(ports.some(p=>p.ratio===3));
    for(const r of E.RES){
      assert.ok(hexes.filter(h=>h.res===r).length>=2);
      assert.ok(ports.some(p=>p.type===r && p.ratio===2));
    }
    assert.deepEqual(new Set(hexes.map(h=>h.num)),new Set([null,2,3,4,5,6,8,9,10,11,12]));
    for(const e of edges) assert.ok(e.hexes.filter(i=>[6,8].includes(hexes[i].num)).length<2);
  }
});

test('Duel Isle wins at eight including a newly bought hidden point',()=>{
  const s=game();
  s.rolled=true;
  for(let i=0;i<4;i++) s.buildings[i]={owner:0,type:i?'city':'settlement'};
  s.devDeck.push('vp');
  Object.assign(s.players[0].res,{ore:1,wheat:1,sheep:1});
  assert.equal(E.publicVP(s,0),7);
  assert.ok(E.act(s,0,{type:'buyDev'}).ok);
  assert.equal(s.winner,0);
  assert.equal(s.vpTarget,8);
});

test('Duel Isle discards above nine even with friendly robber disabled',()=>{
  const s=game({map:'duel',friendlyRobber:false});
  assert.equal(s.friendlyRobber,false);
  s.stack=[[3,4]];
  s.players[0].res.wood=9;
  s.players[1].res.ore=10;
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.deepEqual(s.pending.need,{1:5});
  assert.equal(E.handStatus(s,0).level,'limit');
});

for(const id of Object.keys(E.lobbyMaps)) test(id+' respects visible points for friendly robber placement and theft',()=>{
  const s=game({...E.lobbyMaps[id],friendlyRobber:true});
  if(s.ck) s.ck.raids=1;
  s.pending={type:'robber'};
  const h=E.robberHexes(s)[0], [v,w]=s.board.hexes[h].verts;
  s.buildings[v]={type:'city',owner:1};
  s.players[1].dev.push('vp');
  s.players[1].res.ore=1;
  assert.ok(!E.robberHexes(E.view(s,0)).includes(h));
  assert.equal(E.act(s,0,{type:'moveRobber',h}).ok,false);
  s.pending={type:'steal',cands:[1]};
  assert.equal(E.act(s,0,{type:'steal',target:1}).ok,false);
  s.pending={type:'robber'};
  s.buildings[w]={type:'settlement',owner:1};
  assert.ok(E.act(s,0,{type:'moveRobber',h}).ok);
  assert.equal(s.players[0].res.ore,1);
});

test('friendly pirate protects ships on Island Chase',()=>{
  const s=game({...E.lobbyMaps.chase,friendlyRobber:true});
  s.ck.raids=1;
  s.pending={type:'robber',only:'pirate'};
  const h=E.robberHexes(s)[0],e=s.board.hexes[h].edges[0];
  s.sea.ships[e]=0;
  s.roads[e]=1;
  s.players[1].res.wood=1;
  assert.ok(!E.robberHexes(s).includes(h));
  assert.equal(E.act(s,0,{type:'moveRobber',h}).ok,false);
  s.friendlyRobber=false;
  assert.ok(E.act(s,0,{type:'moveRobber',h}).ok);
  assert.equal(s.players[0].res.wood,1);
});

test('friendly robber defaults to Duel Isle and can be disabled by the host',()=>{
  for(const [key,entry] of Object.entries(E.lobbyMaps)) assert.equal(game(entry).friendlyRobber,key==='duel');
  const s=game({map:'duel',friendlyRobber:false});
  s.pending={type:'robber'};
  const h=E.robberHexes(s)[0];
  s.buildings[s.board.hexes[h].verts[0]]={owner:1,type:'settlement'};
  s.players[1].res.ore=1;
  assert.ok(E.act(s,0,{type:'moveRobber',h}).ok);
  assert.equal(s.players[0].res.ore,1);
});

test('a seven cannot stall when every other tile is protected',()=>{
  const s=game();
  s.stack=[[3,4]];
  const start=s.robber;
  // Isolate the fallback with a board reduced to the desert and one protected tile.
  s.board.hexes=[s.board.hexes[start],s.board.hexes.find(h=>h.res!=='desert')];
  s.robber=0;
  s.buildings[s.board.hexes[1].verts[0]]={owner:0,type:'settlement'};
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.equal(s.pending,null);
  assert.equal(s.robber,0);
});
