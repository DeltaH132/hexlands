// The flying stolen card: the engine marks each steal with the victim's building or ship, and only
// the thief's and the victim's copy names the card; steal.js keeps everyone else on a card back.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('../shared/engine');
const S=require('../public/steal.js');

function doMove(s,a,p=E.actor(s)){ const r=E.act(s,p,a); assert.ok(r.ok,r.error+' '+JSON.stringify(a)); }
function playing(mode,names,map){
  const s=E.createGame(names,{mode,map});
  while(s.phase==='setup'){
    doMove(s,{type:'setupSettlement',v:E.legalSettlements(s,s.current,true)[0]});
    doMove(s,{type:'setupRoad',e:E.legalRoads(s,s.current)[0]});
  }
  s.current=0;s.rolled=true;s.pending=null;
  for(const pl of s.players) pl.res=E.emptyRes();
  return s;
}
const steals=(s,p,after)=>S.fresh(E.view(s,p),after);

test('a bandit steal names the card only for the thief and the victim, and leaves from their city',()=>{
  const s=playing('classic',['A','B','C']);
  const v=Object.keys(s.buildings).map(Number).find(v=>s.buildings[v].owner===1);
  const h=s.board.vertices[v].hexes.find(i=>i!==s.robber&&s.board.hexes[i].res!=='sea');
  // Only seat 1 next to h, with a city there.
  for(const u of s.board.hexes[h].verts) if(s.buildings[u]&&u!==v) delete s.buildings[u];
  s.buildings[v]={owner:1,type:'city'};
  s.players[1].res={...E.emptyRes(),ore:1};
  const before=s.seq;
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h},0);
  const thief=steals(s,0,before),victim=steals(s,1,before),other=steals(s,2,before);
  assert.deepEqual(thief,[{from:1,to:0,at:{kind:'v',id:v},item:'ore'}]);
  assert.deepEqual(victim,thief);
  assert.deepEqual(other,[{from:1,to:0,at:{kind:'v',id:v}}],'the third seat never gets the item');
  assert.doesNotMatch(JSON.stringify(E.view(s,2).events.filter(e=>e.seq>before)),/ore/);
  assert.equal(S.face(thief[0],0),'ore');
  assert.equal(S.face(thief[0],1),'ore');
  assert.equal(S.face(thief[0],2),null,'even a leaked item is drawn as a card back for others');
  const view=E.view(s,2);
  assert.deepEqual(S.source(view,other[0]),{x:view.board.vertices[v].x,y:view.board.vertices[v].y});
});

test('a pirate steal leaves from the victim\'s ship, for the single-owner and the chosen-owner case',()=>{
  const s=playing('sea',['Hatt','HUSS','Kai'],'horizon');
  const isSea=h=>s.board.hexes[h].res==='sea';
  const quiet=()=>s.board.hexes.findIndex((x,i)=>isSea(i)&&i!==s.sea.pirate&&!x.edges.some(e=>s.roads[e]!=null)&&!x.verts.some(v=>s.buildings[v]));
  const coast=h=>s.board.hexes[h].edges.filter(e=>s.board.edges[e].hexes.some(i=>!isSea(i)));
  const h=quiet(),[a]=coast(h);
  s.roads[a]=1;s.sea.ships[a]=0;
  s.players[1].res={...E.emptyRes(),wood:1};
  let before=s.seq;
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h},0);
  assert.deepEqual(steals(s,0,before),[{from:1,to:0,at:{kind:'e',id:a},item:'wood'}]);
  assert.deepEqual(steals(s,2,before),[{from:1,to:0,at:{kind:'e',id:a}}]);
  const g=quiet(),[c,d]=coast(g);
  s.roads[c]=1;s.sea.ships[c]=0;s.roads[d]=2;s.sea.ships[d]=0;
  s.players[1].res={...E.emptyRes(),wood:1};
  s.players[2].res={...E.emptyRes(),sheep:1};
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h:g},0);
  before=s.seq;
  doMove(s,{type:'steal',target:2},0);
  assert.deepEqual(steals(s,2,before),[{from:2,to:0,at:{kind:'e',id:d},item:'sheep'}]);
  assert.deepEqual(steals(s,1,before),[{from:2,to:0,at:{kind:'e',id:d}}]);
  const view=E.view(s,1),[p,q]=view.board.edges[d].v.map(i=>view.board.vertices[i]);
  assert.deepEqual(S.source(view,steals(s,1,before)[0]),{x:(p.x+q.x)/2,y:(p.y+q.y)/2});
});

test('a two-player steal still reaches both seats with the card',()=>{
  const s=playing('classic',['A','B']);
  const v=Object.keys(s.buildings).map(Number).find(v=>s.buildings[v].owner===1);
  const h=s.board.vertices[v].hexes.find(i=>i!==s.robber);
  s.players[1].res={...E.emptyRes(),brick:1};
  const before=s.seq;
  s.pending={type:'robber'};
  doMove(s,{type:'moveRobber',h},0);
  if(s.pending?.type==='steal') doMove(s,{type:'steal',target:1},0);
  assert.equal(steals(s,0,before)[0].item,'brick');
  assert.equal(steals(s,1,before)[0].item,'brick');
});

test('the page loads the flight and Espionage\'s Pass becomes the corner ×',()=>{
  const html=fs.readFileSync(require.resolve('../public/index.html'),'utf8');
  assert.match(html,/<script src="steal\.js\?v=[^"]+"><\/script>/);
  assert.match(html,/href="steal\.css\?v=/);
  assert.match(html,/'steal\.js'/);
  const css=fs.readFileSync(require.resolve('../public/steal.css'),'utf8');
  assert.match(css,/pointer-events:none/);
  const client=fs.readFileSync(require.resolve('../public/client.js'),'utf8');
  assert.match(client,/STEAL_PICKS=\['Espionage · take a progress card'\]/);
  assert.match(client,/"Don't steal"/);
});

test('hand caption names the resource only for the two involved seats',()=>{
  const players=[{name:'A'},{name:'B'},{name:'C'}];
  const steal={from:1,to:0,item:'wood'};
  assert.equal(S.caption({players,me:1},steal),'A stole 1 wood from you');
  assert.equal(S.caption({players,me:0},steal),'You stole 1 wood from B');
  assert.equal(S.caption({players,me:2},steal),'A stole a card from B');
  assert.equal(S.caption({players,me:2},{from:1,to:0}),'A stole a card from B');
});
