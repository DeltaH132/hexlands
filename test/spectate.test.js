const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=require('../shared/engine.js');
const camera=import('data:text/javascript;base64,'+
  fs.readFileSync(require.resolve('../public/board3d/activity.js')).toString('base64'));

test('Spectate is available at every graphics tier',async()=>{
  const {canSpectate}=await camera;
  assert.deepEqual([0,1,2,3,4,5].filter(canSpectate),[0,1,2,3,4]);
});

test('nearby activity reinforces a target, then decays to overview',async()=>{
  const {hottest}=await camera;
  const point=(x,weight,time=0)=>({x,y:0,weight,time});
  const events=[point(0,8),point(5,6),point(5.5,6)];
  assert.equal(hottest(events,0),events[1]);
  events.push(point(-4,6,4500));
  assert.equal(hottest(events,4500),events[3]);
  assert.equal(hottest(events,20000),null);
});

test('production ignores blocked and empty hexes, repeated syncs add no heat',async()=>{
  const {activity}=await camera;
  const old=engine.view(engine.createGame(['A','B']),0);
  const h=old.board.hexes.find(h=>h.num);
  const i=old.board.hexes.indexOf(h);
  old.buildings[h.verts[0]]={type:'settlement',owner:0};
  const v={...old,rolled:true,dice:[Math.floor(h.num/2),Math.ceil(h.num/2)]};
  const produced=v=>activity(old,v,100).some(p=>p.x===h.x&&p.y===h.y&&p.weight===4);
  assert.ok(produced(v));
  assert.ok(!produced({...v,robber:i}));
  assert.ok(!produced({...v,buildings:{}}));
  assert.deepEqual(activity(v,v,100),[]);
});

test('ships, theft, upgrades, knights and trade fallback use board coordinates',async()=>{
  const {activity}=await camera;
  const old=engine.view(engine.createGame(['A','B']),0);
  old.buildings[2]={owner:old.current,type:'settlement'};
  const {vertices,edges}=old.board;
  const [a,b]=edges[0].v.map(i=>vertices[i]);
  const where=changes=>activity(old,{...old,...changes},10).map(p=>[p.x,p.y]);
  const ship=[(a.x+b.x)/2,(a.y+b.y)/2],home=[vertices[2].x,vertices[2].y];
  assert.deepEqual(where({roads:{0:0},sea:{ships:{0:0}}}),[ship]);
  assert.deepEqual(where({events:[{seq:1,steal:{at:{kind:'e',id:0}}}]}),[ship]);
  assert.deepEqual(where({buildings:{2:{owner:old.current,type:'city'}}}),[home]);
  assert.deepEqual(where({ck:{units:{2:{owner:0}}}}),[home]);
  assert.deepEqual(where({trade:{}}),[home]);
});

test('harvest uses paid sources once and spectator rolls use public log entries',async()=>{
  const {activity}=await camera;
  const old=engine.view(engine.createGame(['A','B']),0);
  const h=old.board.hexes.find(h=>h.num);
  const i=old.board.hexes.indexOf(h);
  old.buildings[h.verts[0]]={type:'settlement',owner:0};
  const dice=[Math.floor(h.num/2),Math.ceil(h.num/2)];
  const v={...old,rolled:true,dice,harvest:{turn:old.turnNo,sources:[{h:i},{h:i}]}};
  assert.equal(activity(old,v,0).length,1);
  assert.deepEqual(activity(old,{...v,harvest:{turn:old.turnNo,sources:[]}},0),[]);
  const publicRoll={...old,rolled:undefined,dice,log:[...old.log,'A rolled '+h.num+'.']};
  assert.ok(activity(old,publicRoll,0).length);
  assert.deepEqual(activity(publicRoll,publicRoll,0),[]);
});

test('scenery favors a metropolis and includes the offshore landmarks',async()=>{
  const {scenery}=await camera;
  const v=engine.view(engine.createGame(['A','B']),0);
  v.buildings={1:{},5:{metro:true}};
  const spots=scenery(v,{left:-8,right:8},1,true);
  assert.equal(spots[0],v.board.vertices[5]);
  assert.ok(spots.some(p=>p.x===8)&&spots.some(p=>p.x===-8));
  assert.ok(spots.includes(v.board.ports[0]));
});

test('flight climbs before a ridge and eases back down on either side',async()=>{
  const {clearance}=await camera;
  const path=Array.from({length:101},(_,i)=>({x:i/10,y:.8,z:0}));
  clearance(path,x=>x===5?2:0);
  assert.ok(path[50].y>=2.23);
  assert.equal(path[0].y,.8);
  assert.equal(path[100].y,.8);
  for(let i=1;i<path.length;i++)assert.ok(Math.abs(path[i].y-path[i-1].y)<.069);
});

test('a high cloud entry does not lift the entire path over flat water',async()=>{
  const {clearance}=await camera;
  const path=[{x:0,y:20,z:0},{x:1,y:.8,z:1}];
  clearance(path,()=>0);
  assert.equal(path[1].y,.8);
});

test('TV counts public knights separately from strength and keeps hands private',()=>{
  const s=engine.createGame(['A','B'],{mode:'cities'});
  s.ck.units={
    1:{owner:0,rank:2,active:true},2:{owner:0,rank:1,active:true},
    3:{owner:0,rank:3,active:false},4:{owner:1,rank:1,active:false}
  };
  s.players[0].res.wheat=3;
  s.players[0].dev=['Crane'];
  s.players[1].newDev=['PRIVATE'];
  s.players[0].defender=1;
  s.buildings[5]={type:'city',owner:0,metro:'Science',wall:true};
  const tv=engine.spectate(s);
  assert.deepEqual(tv.players.map(p=>[p.army.filter(k=>k.active).length,p.idle,p.knights]),[[2,1,3],[0,1,0]]);
  for(const [i,p] of tv.players.entries()){
    const opponent=engine.view(s,1-i).players[i];
    for(const key of ['army','idle','safe','progress','defender','metro']) assert.deepEqual(p[key],opponent[key]);
    for(const key of ['res','dev','newDev','totalVP']) assert.ok(!(key in p));
  }
  assert.doesNotMatch(JSON.stringify(tv),/PRIVATE|Crane|"(decks|choices|next)":/);
});

test('TV shows revealed points and public pirate cues without theft receipts',()=>{
  const s=engine.createGame(['A','B'],{mode:'sea'});
  s.players[0].revealedVP=1;
  s.pending={type:'robber',only:'pirate'};
  assert.equal(engine.spectate(s).pending.only,'pirate');
  s.pending={type:'steal',pirate:true,cands:[1]};
  s.log=[{seq:1,only:[0,1],msg:'PRIVATE',steal:{from:1,to:0,item:'PRIVATE',at:{kind:'e',id:3}}}];
  const tv=engine.spectate(s);
  assert.equal(tv.players[0].revealedVP,1);
  assert.deepEqual(tv.pending,{type:'steal',pirate:true});
  assert.deepEqual(tv.events[0].steal,{from:1,to:0,at:{kind:'e',id:3}});
  assert.doesNotMatch(JSON.stringify(tv),/PRIVATE/);
});
