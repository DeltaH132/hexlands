const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function doMove(s,a,p=E.actor(s)){
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error+' '+JSON.stringify(a));
}
function table(mode='classic'){
  const s=E.createGame(['Red','Blue'],{mode,map:'horizon'});
  while(s.phase==='setup'){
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
function hold(s,p,n){
  for(const r of Object.keys(s.players[p].res)) s.players[p].res[r]=0;
  const kinds=Object.keys(s.players[p].res);
  for(let i=0;i<n;i++) s.players[p].res[kinds[i%kinds.length]]++;
}
for(const mode of ['classic','cities','sea']){
  test(mode+': no warning under the limit of 7',()=>{
    const s=table(mode);hold(s,0,6);
    assert.equal(E.handWarning(s,0),null);
    assert.equal(E.view(s,0).handWarning,null);
  });
  test(mode+': at the limit warns without a loss',()=>{
    const s=table(mode);hold(s,0,7);
    assert.deepEqual(E.view(s,0).handWarning,{held:7,limit:7,over:false,lose:0});
  });
  test(mode+': over the limit loses half, rounded down',()=>{
    const s=table(mode);hold(s,0,9);
    assert.deepEqual(E.view(s,0).handWarning,{held:9,limit:7,over:true,lose:4});
    hold(s,0,12);
    assert.equal(E.view(s,0).handWarning.lose,6);
  });
  test(mode+': each player sees only their own warning',()=>{
    const s=table(mode);hold(s,0,10);hold(s,1,3);
    assert.equal(E.view(s,0).handWarning.held,10);
    assert.equal(E.view(s,1).handWarning,null);
  });
}
test('no warning during setup',()=>{
  const s=E.createGame(['Red','Blue'],{mode:'classic',map:'horizon'});
  hold(s,0,9);
  assert.equal(E.handWarning(s,0),null);
});
test('cities: each wall raises the limit by two, matching the discard rule',()=>{
  const s=table('cities');
  const v=Object.keys(s.buildings).find(v=>s.buildings[v].owner===0);
  s.buildings[v].type='city';s.buildings[v].wall=true;
  hold(s,0,9);
  assert.deepEqual(E.view(s,0).handWarning,{held:9,limit:9,over:false,lose:0});
  assert.equal(E.view(s,0).players[0].safe,9);
  hold(s,0,10);
  assert.deepEqual(E.view(s,0).handWarning,{held:10,limit:9,over:true,lose:5});
});
