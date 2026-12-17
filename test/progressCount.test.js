const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function game(names,opts) {
  const s=E.createGame(names,opts);
  while(s.phase==='setup') {
    const p=E.actor(s);
    assert.ok(E.act(s,p,{type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]}).ok);
    assert.ok(E.act(s,p,{type:'setupRoad',e:E.legalRoads(s,p)[0]}).ok);
  }
  return s;
}
const hands=[['Merchant','Alchemy','Espionage','Wedding'],['Crane'],[],['Merchant','Merchant','Diplomacy','Smithing','Taxation']];
for(const [label,opts] of [['Castles & Raiders',{mode:'cities'}],['Island Chase',{mode:'sea',map:'chase'}]]) {
  test(label+': every viewer sees each player\'s progress card count per track, never the cards',()=>{
    const s=game(['A','B','C','D'],opts);
    hands.forEach((h,i)=>{s.players[i].dev=h.slice();});
    const expect=[{Trade:1,Politics:2,Science:1},{Trade:0,Politics:0,Science:1},{Trade:0,Politics:0,Science:0},{Trade:2,Politics:2,Science:1}];
    for(let me=0;me<4;me++) {
      const v=E.view(s,me);
      v.players.forEach((pl,i)=>{
        assert.deepEqual(pl.progress,expect[i]);
        assert.equal(pl.devCount,hands[i].length);
        assert.equal(Object.values(pl.progress).reduce((a,b)=>a+b,0),pl.devCount);
        if(i!==me) assert.equal(pl.dev,null);
      });
      const rivals=JSON.stringify(v.players.filter((_,i)=>i!==me));
      for(const [i,h] of hands.entries()) if(i!==me) for(const c of h) assert.ok(!rivals.includes(c),c+' leaked to seat '+me);
    }
  });
}
test('the progress card hand limit is a rule the client can read',()=>{
  assert.equal(require('../public/cities.js').rules.progressLimit,4);
});
test('classic games send no per-track progress counts',()=>{
  const s=game(['A','B']);
  assert.equal(E.view(s,0).players[1].progress,undefined);
});
