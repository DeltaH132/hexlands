const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function play(s,a,p=E.actor(s)) {
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error);
}
function game(names=['Red','Blue','Green']) {
  const s=E.createGame(names,{mode:'cities'});
  while(s.phase==='setup') {
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  return s;
}
// Event die values: 1-3 ship, 4 Science, 5 Trade, 6 Politics.
function roll(s,white,red,event) {
  const rand=Math.random, values=[white,red,event];
  try {
    Math.random=()=>(values.shift()-.5)/6;
    play(s,{type:'roll'});
  } finally {Math.random=rand;}
}
const fresh=(s,p)=>E.view(s,p).events.filter(e=>e.seq===s.seq);

test('a city gate lists who drew and who missed, with no hidden card names',()=>{
  const s=game();
  const [a,b,c]=[s.current,(s.current+1)%3,(s.current+2)%3];
  s.players[a].levels.Science=2;
  s.players[b].levels.Science=1;
  s.players[c].levels.Science=0;
  s.ck.decks.Science.push('Mining','Alchemy');
  roll(s,3,3,4);
  assert.deepEqual(s.players[a].dev,['Alchemy']);
  assert.deepEqual(s.players[b].dev,[]);
  for(const p of [a,b,c]) {
    const events=fresh(s,p), g=events.find(e=>e.gate);
    assert.deepEqual({...g.gate,results:undefined},{track:'Science',red:3,min:2,results:undefined});
    assert.deepEqual(g.gate.results.map(r=>[r.p,r.level,r.drew]),[[a,2,'card'],[b,1,null],[c,0,null]]);
    assert.match(g.msg,/Science gate · red 3 · Science 2\+ draws\. No card: .*\(Science 1\), .*\(Science 0\)\./);
    const drawn=events.filter(e=>e.drew);
    assert.equal(drawn.length,1,'one draw event per viewer');
    assert.equal(drawn[0].drew.p,a);
    assert.equal(drawn[0].drew.track,'Science');
    if(p===a) {
      assert.equal(drawn[0].drew.name,'Alchemy');
      assert.equal(drawn[0].msg,'You drew Loaded Dice.','the log shows the display name');
    } else {
      assert.equal(drawn[0].drew.name,undefined);
      assert.ok(!/Alchemy|Loaded Dice/.test(JSON.stringify(E.view(s,p).events)),'rivals never see the card');
    }
  }
});

test('level n draws on red 1 to n+1, and nobody draws at level 0',()=>{
  for(const [red,level,draws] of [[1,1,true],[2,1,true],[3,1,false],[6,5,true],[6,4,false],[1,0,false]]) {
    const s=game(['A','B']),p=s.current;
    s.players[p].levels.Trade=level;
    roll(s,4,red,5);
    const g=fresh(s,p).find(e=>e.gate).gate;
    assert.equal(g.min,Math.max(1,red-1));
    assert.equal(g.results.find(r=>r.p===p).drew,draws?'card':null,`red ${red}, level ${level}`);
    assert.equal(s.players[p].dev.length,draws?1:0);
  }
});

test('revealed point cards and empty decks are reported to everyone',()=>{
  const s=game(['A','B']),[a,b]=[s.current,1-s.current];
  s.players[a].levels.Politics=3;
  s.players[b].levels.Politics=3;
  s.ck.decks.Politics=['Constitution'];
  roll(s,2,2,6);
  for(const p of [a,b]) {
    const g=fresh(s,p).find(e=>e.gate).gate;
    assert.deepEqual(g.results.map(r=>r.drew),['points','empty']);
    const events=fresh(s,p).filter(e=>e.drew);
    assert.deepEqual(events.map(e=>e.drew),[{p:a,track:'Politics',name:'Constitution',points:true},{p:b,track:'Politics',empty:true}]);
  }
});

test('ship rolls carry no gate data',()=>{
  const s=game(['A','B']);
  s.players[s.current].levels.Science=5;
  roll(s,2,2,1);
  assert.ok(!fresh(s,0).some(e=>e.gate||e.drew));
});

test('a restored seat gets only its own hand and private draw events',()=>{
  const s=game();
  s.players[0].levels.Science=5;
  s.ck.decks.Science.push('Alchemy');
  roll(s,2,2,4);
  const restored=E.upgrade(JSON.parse(JSON.stringify(s)));
  for(const seat of [1,2]){
    const v=E.view(restored,seat);
    assert.deepEqual(v.players[seat].res,s.players[seat].res);
    for(const [i,pl] of v.players.entries()) if(i!==seat)
      assert.deepEqual([pl.res,pl.dev,pl.newDev],[null,null,null]);
    assert.ok(!JSON.stringify(v).includes('Alchemy'));
    assert.equal(v.ck.decks,undefined);
    assert.equal(v.ck.queue,undefined);
  }
  assert.deepEqual(E.view(restored,0).players[0].dev,['Alchemy']);
});
