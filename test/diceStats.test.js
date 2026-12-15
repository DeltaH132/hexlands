const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');

function table(opts={}){
  const s=E.createGame(['A','B'],opts);
  for(let i=0;i<4;i++){
    const p=E.actor(s);
    assert.ok(E.act(s,p,{type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]}).ok);
    assert.ok(E.act(s,p,{type:'setupRoad',e:E.legalRoads(s,p)[0]}).ok);
  }
  return s;
}
// Roll a chosen total by forcing Math.random (random mode) for one roll, then end the turn.
function roll(s,total){
  const a=Math.min(6,total-1),b=total-a,seq=[(a-1)/6+1e-9,(b-1)/6+1e-9],real=Math.random;
  Math.random=()=>seq.length?seq.shift():real();
  try{assert.ok(E.act(s,s.current,{type:'roll'}).ok);}finally{Math.random=real;}
  assert.equal(s.dice[0]+s.dice[1],total);
  s.pending=null;
  for(const pl of s.players)pl.res=E.emptyRes();
  assert.ok(E.act(s,s.current,{type:'endTurn'}).ok);
}

test('random mode counts sevens and rolls since the last 7',()=>{
  const s=table();
  assert.deepEqual([s.stats.sevens,s.stats.sinceSeven],[0,0]);
  for(const t of [6,8,7,5,9,9]) roll(s,t);
  const v=E.view(s,0).stats;
  assert.equal(v.rolls,6);
  assert.equal(v.sevens,1);
  assert.equal(v.sinceSeven,3);
  assert.deepEqual(v.most,[9]);
  assert.deepEqual(v.least,[2,3,4,10,11,12]);
  roll(s,7);
  assert.equal(E.view(s,1).stats.sinceSeven,0);
  assert.equal(E.view(s,1).stats.sevens,2);
});

test('view exposes 2d6 odds and expected counts for both dice modes',()=>{
  for(const diceMode of ['random','stack']){
    const s=table({diceMode});
    for(let i=0;i<36;i++){
      assert.ok(E.act(s,s.current,{type:'roll'}).ok);
      s.pending=null;for(const pl of s.players)pl.res=E.emptyRes();
      assert.ok(E.act(s,s.current,{type:'endTurn'}).ok);
    }
    const v=E.view(s,0).stats;
    assert.deepEqual(v.ways,[1,2,3,4,5,6,5,4,3,2,1]);
    assert.deepEqual(v.expected,v.ways);
    assert.equal(v.rolls,36);
    assert.equal(v.totals.reduce((a,b)=>a+b),36);
    assert.equal(v.sevens,v.totals[5]);
    const max=Math.max(...v.totals);
    assert.deepEqual(v.most,v.totals.map((c,i)=>c===max?i+2:0).filter(Boolean));
    if(diceMode==='stack'){assert.equal(v.draws,36);assert.equal(v.resets,2);}
    else assert.equal(v.draws,0);
  }
});

test('rooms from before sevens tracking get safe defaults',()=>{
  const s=table();
  for(const t of [7,4,8]) roll(s,t);
  // An older room: no sevens or sinceSeven fields.
  delete s.stats.sevens;delete s.stats.sinceSeven;
  let v=E.view(s,0).stats;
  assert.equal(v.sevens,1);
  assert.equal(v.sinceSeven,null);           // unknown until the next 7
  roll(s,6);
  assert.equal(E.view(s,0).stats.sinceSeven,null);
  roll(s,7);
  v=E.view(s,0).stats;
  assert.deepEqual([v.sevens,v.sinceSeven,v.rolls],[2,0,5]);
  // A room with no 7 yet can derive rolls since the last 7 exactly.
  const t=table();
  roll(t,5);roll(t,6);
  delete t.stats.sevens;delete t.stats.sinceSeven;
  assert.equal(E.view(t,0).stats.sinceSeven,2);
  roll(t,8);
  assert.equal(E.view(t,0).stats.sinceSeven,3);
});

test('a fresh game reports empty extremes',()=>{
  const v=E.view(table(),0).stats;
  assert.deepEqual([v.rolls,v.most,v.least,v.expected[5]],[0,[],[],0]);
});

test('a partial legacy stack save keeps its place through the next reset',()=>{
  const s=table({diceMode:'stack'});
  s.stack.length=19;
  s.stats={totals:[0,0,0,0,0,0,17,0,0,0,0]};
  E.upgrade(s);
  assert.equal(s.stats.draws,17);
  assert.equal(s.stats.rolls,17);
  assert.ok(E.act(s,s.current,{type:'roll'}).ok);
  const {draws,resets,lastReset}=E.view(s,0).stats;
  assert.deepEqual([draws,resets,lastReset],[18,1,18]);
});
