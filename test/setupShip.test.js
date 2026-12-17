const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const RP=require('../public/route');
const isSea=(s,e)=>s.board.edges[e].hexes.some(h=>s.board.hexes[h].res==='sea');
function coastal(s){
  return E.legalSettlements(s,s.current,true).find(v=>s.board.vertices[v].edges.some(e=>
    !s.board.edges[e].hexes.includes(s.sea.pirate)&&isSea(s,e)));
}
for(const map of ['chase','horizon','isles','passage'].filter(m=>E.maps[m])) test(map+': a coastal starting settlement can take a ship instead of a road',()=>{

  const s=E.createGame(['Red','Blue'],{mode:'sea',map});
  assert.ok(s.sea,'Tides & Sails game');
  const p=s.current;
  assert.ok(E.act(s,p,{type:'setupSettlement',v:coastal(s)}).ok);
  const V=E.view(s,p),o=RP.options(V,p,E);
  assert.ok(o.ships.length>0,'ship edges offered');
  assert.ok(o.roads.length>0,'road edges offered');
  assert.ok(o.both);
  assert.deepEqual([...o.edges].sort(),[...new Set([...o.roads,...o.ships])].sort());
  // An edge that can take either follows the toggle; a sea-only edge is always a ship.
  for(const e of o.edges){
    const r=o.roads.includes(e),sh=o.ships.includes(e);
    assert.equal(o.isShip(e,false),sh&&!r);
    assert.equal(o.isShip(e,true),sh);
  }
  const e=o.ships[0],before=s.players[p].pieces.ship;
  const res=E.act(s,p,{type:'setupRoad',ship:o.isShip(e,true),e});
  assert.ok(res.ok,res.error);
  assert.equal(s.sea.ships[e],0);
  assert.equal(s.roads[e],p);
  assert.equal(s.players[p].pieces.ship,before-1);
  assert.match(s.log.at(-1).msg||s.log.at(-1).text||JSON.stringify(s.log.at(-1)),/ship/);
});
test('a ship cannot go on a land-only edge in setup',()=>{
  const s=E.createGame(['Red','Blue'],{mode:'sea',map:'horizon'}),p=s.current;
  E.act(s,p,{type:'setupSettlement',v:coastal(s)});
  const land=E.legalRoads(s,p).find(e=>!isSea(s,e));
  if(land==null) return;
  assert.equal(E.act(s,p,{type:'setupRoad',ship:true,e:land}).ok,false);
});
test('classic setup offers roads only',()=>{
  const s=E.createGame(['Red','Blue'],{mode:'classic'}),p=s.current;
  E.act(s,p,{type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]});
  const o=RP.options(E.view(s,p),p,E);
  assert.equal(o.ships.length,0);
  assert.equal(o.both,false);
  assert.ok(o.edges.every(e=>!o.isShip(e,true)));
});
test('an inland settlement offers roads only',()=>{
  const s=E.createGame(['Red','Blue'],{mode:'sea',map:'horizon'}),p=s.current;
  const v=E.legalSettlements(s,p,true).find(v=>s.board.vertices[v].edges.every(e=>!isSea(s,e)));
  if(v==null) return;
  E.act(s,p,{type:'setupSettlement',v});
  const o=RP.options(E.view(s,p),p,E);
  assert.equal(o.ships.length,0);
  assert.equal(o.both,false);
});
test('the page loads route.js before client.js',()=>{
  const html=require('fs').readFileSync(require('path').join(__dirname,'../public/index.html'),'utf8');
  assert.ok(html.indexOf('src="route.js')>0&&html.indexOf('src="route.js')<html.indexOf('src="client.js'));
  assert.match(html,/id="routePick"/);
});
