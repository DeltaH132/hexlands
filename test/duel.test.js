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
    assert.equal(robber,-1);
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

for(const id of Object.keys(E.lobbyMaps).filter(k=>k!=='duel')) test(id+' respects visible points for friendly robber placement and theft',()=>{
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

test('friendly robber is off by default and never applies on Duel Isle',()=>{
  for(const entry of Object.values(E.lobbyMaps)) assert.equal(game(entry).friendlyRobber,false);
  assert.equal(game({map:'duel',friendlyRobber:true}).friendlyRobber,false);
  assert.equal(game({...E.lobbyMaps.classic,friendlyRobber:true}).friendlyRobber,true);
});

test('a seven cannot stall when every other tile is protected',()=>{
  const s=game({...E.lobbyMaps.classic,friendlyRobber:true});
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

// ---------- Duel Isle has no bandit ----------
const lines=s=>s.log.filter(e=>!e.only).map(e=>e.msg);

test('Duel Isle never places the bandit and it never blocks production',()=>{
  for(let i=0;i<50;i++){
    const s=E.createGame(['A','B'],E.lobbyMaps.duel);
    assert.equal(s.robber,-1);
    assert.equal(E.view(s,0).robber,-1);
    assert.equal(E.spectate(s).robber,-1);
  }
  const s=game();
  const hi=s.board.hexes.findIndex(h=>h.num===6||h.num===8);
  const h=s.board.hexes[hi];
  s.buildings[h.verts[0]]={owner:1,type:'settlement'};
  s.stack=[[h.num-3,3]];
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.equal(s.players[1].res[h.res],1);
  assert.equal(s.pending,null);
  assert.deepEqual(E.robberHexes(s),[]);
});

test('Duel Isle seven without discards takes one random card from the other player',()=>{
  const s=game();
  s.stack=[[3,4]];
  s.players[1].res.ore=2;
  s.players[1].res.wood=1;
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.equal(s.pending,null);
  assert.equal(E.sumRes(s.players[0].res),1);
  assert.equal(E.sumRes(s.players[1].res),2);
  assert.ok(lines(s).includes('A rolled 7 and took a card from B.'));
  const receipt=s.log.at(-1);
  assert.deepEqual(receipt.only,[0,1]);
  assert.match(receipt.msg,/^A stole 1 (ore|wood) from B\.$/);
  assert.equal(receipt.steal.at,null);
  assert.ok(E.spectate(s).events.some(e=>e.msg==='A rolled 7 and took a card from B.' && e.steal?.from===1));
  // The turn carries on as usual.
  assert.ok(E.act(s,0,{type:'endTurn'}).ok);
});

test('Duel Isle seven discards above nine first, then the roller takes a card',()=>{
  const s=game();
  s.stack=[[4,3]];
  s.players[0].res.wood=10;
  s.players[1].res.ore=12;
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.deepEqual(s.pending,{type:'discard',need:{0:5,1:6}});
  assert.equal(E.act(s,0,{type:'moveRobber',h:0}).ok,false);
  assert.ok(E.act(s,1,{type:'discard',res:{ore:6}}).ok);
  assert.equal(s.players[0].res.ore,0,'no steal until every discard is in');
  assert.ok(E.act(s,0,{type:'discard',res:{wood:5}}).ok);
  assert.equal(s.pending,null);
  assert.equal(s.players[0].res.ore,1);
  assert.equal(s.players[1].res.ore,5);
  assert.equal(lines(s).at(-1),'A rolled 7 and took a card from B.');
});

test('Duel Isle seven against an empty hand takes nothing',()=>{
  const s=game();
  s.stack=[[1,6]];
  s.players[0].res.brick=2;
  assert.ok(E.act(s,0,{type:'roll'}).ok);
  assert.equal(s.pending,null);
  assert.equal(E.sumRes(s.players[0].res),2);
  assert.equal(lines(s).at(-1),'A rolled 7 · B has no cards to take.');
  assert.ok(!s.log.some(e=>e.steal));
});

test('Duel Isle Knight takes a random card and counts toward Strongest Guard',()=>{
  const s=game();
  s.rolled=true;
  s.players[0].dev.push('knight');
  s.players[0].knights=2;
  s.players[1].res.sheep=1;
  assert.ok(E.act(s,0,{type:'playDev',card:'knight'}).ok);
  assert.equal(s.pending,null);
  assert.equal(s.players[0].res.sheep,1);
  assert.equal(s.players[1].res.sheep,0);
  assert.equal(s.players[0].knights,3);
  assert.equal(s.largestArmy,0);
  assert.ok(lines(s).includes("A's Knight took a card from B."));
  // A second Knight next turn against an empty hand is still played and counted.
  s.devPlayed=false;s.players[0].dev.push('knight');
  assert.ok(E.act(s,0,{type:'playDev',card:'knight'}).ok);
  assert.equal(s.pending,null);
  assert.equal(s.players[0].knights,4);
  assert.equal(lines(s).at(-1),"A's Knight · B has no cards to take.");
});

test('other maps still move the bandit on a seven and a Knight',()=>{
  for(const [id,entry] of Object.entries(E.lobbyMaps)){
    const s=game(entry);
    // Castles & Raiders maps keep their own raid-gated bandit, covered elsewhere.
    if(id==='duel'||s.ck) continue;
    assert.ok(s.robber>=0 && s.board.hexes[s.robber].res==='desert');
    s.stack=[[3,4]];
    s.players[1].res.ore=1;
    assert.ok(E.act(s,0,{type:'roll'}).ok);
    assert.equal(s.pending.type,'robber',id);
    assert.equal(s.players[1].res.ore,1);
    const k=game(entry);
    k.rolled=true;k.players[0].dev.push('knight');
    assert.ok(E.act(k,0,{type:'playDev',card:'knight'}).ok);
    assert.equal(k.pending.type,'robber',id);
  }
});

test('a Duel Isle room saved with a bandit and a pending move restores and carries on',()=>{
  const s=game();
  s.robber=s.board.hexes.findIndex(h=>h.res==='desert');
  s.friendlyRobber=true;
  s.rolled=true;s.dice=[3,4];
  s.pending={type:'robber'};
  s.players[1].res.wheat=1;
  const saved=JSON.parse(JSON.stringify(s));
  E.upgrade(saved);
  assert.equal(saved.robber,-1);
  assert.equal(saved.friendlyRobber,false);
  assert.equal(saved.pending,null);
  assert.equal(saved.players[0].res.wheat,1);
  assert.equal(lines(saved).at(-1),'A took a card from B.');
  assert.ok(E.act(saved,0,{type:'endTurn'}).ok);
  // A pending steal choice is settled the same way; a discard stays and steals once it is done.
  const t=JSON.parse(JSON.stringify(s));
  t.pending={type:'steal',cands:[1]};
  E.upgrade(t);
  assert.equal(t.pending,null);
  assert.equal(t.players[0].res.wheat,1);
  const d=JSON.parse(JSON.stringify(s));
  d.players[1].res.wheat=10;
  d.pending={type:'discard',need:{1:5}};
  E.upgrade(d);
  assert.deepEqual(d.pending,{type:'discard',need:{1:5}});
  assert.ok(E.act(d,1,{type:'discard',res:{wheat:5}}).ok);
  assert.equal(d.pending,null);
  assert.equal(d.players[0].res.wheat,1);
});

test('bots finish Duel Isle with sevens and knights and never stall',t=>{
  const {step}=require('../shared/ai/bot');
  for(const start of [7,103919,424242]){
    let seed=start;
    t.mock.method(Math,'random',()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296));
    const s=E.createGame(['A','B'],{...E.lobbyMaps.duel,first:0}), memory=[];
    const seen=new Set();
    while(s.phase!=='over'&&s.seq<2500){
      const p=E.actor(s);
      const a=step(s,p,p?{difficulty:'hard',personality:'trader'}:{difficulty:'normal',personality:'builder'},memory,assert.fail);
      seen.add(a.type==='playDev'?a.card:a.type);
      assert.notEqual(s.pending?.type,'robber');
      assert.notEqual(s.pending?.type,'steal');
      assert.equal(s.robber,-1);
    }
    assert.equal(s.phase,'over');
    assert.ok(s.stats.sevens>0);
    assert.ok(!seen.has('moveRobber') && !seen.has('steal'));
    t.mock.restoreAll();
  }
});
