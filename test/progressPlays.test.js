const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function act(s,a) {
  const result=E.act(s,E.actor(s),a);
  assert.ok(result.ok,result.error);
}
function fixture() {
  const s=E.createGame(['Ada','Robin','Sam'],{mode:'cities'});
  while(s.phase==='setup') {
    act(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    act(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  const p=s.current,q=(p+1)%3;
  const site=Object.keys(s.buildings).find(v=>s.buildings[v].owner===p);
  const h=s.board.vertices[site].hexes[0];
  const edge=Object.keys(s.roads).find(e=>s.roads[e]===p);
  const free=s.board.edges[edge].v.find(v=>!s.buildings[v]);
  const available=Object.keys(s.board.vertices).filter(v=>!s.buildings[v]&&Number(v)!==free);
  s.ck.units[free]={owner:q,rank:1,active:false};
  for(const v of available.slice(0,2)) s.ck.units[v]={owner:p,rank:1,active:false};
  s.ck.raids=1;
  s.players[q].defender++;
  s.players[q].dev=['Medicine'];
  s.players.forEach(pl=>Object.assign(pl.res,{coin:2,wheat:2,ore:2}));
  return {s,p,q,h};
}
function choose(s,filter) {
  const c=E.view(s,E.actor(s)).ck.choices.find(filter);
  assert.ok(c,s.pending?.title);
  act(s,{type:'cities',seq:s.seq,id:c.id});
}
const plays=(s,p)=>E.view(s,p).events.filter(e=>e.seq===s.seq&&e.play);
function setup(name) {
  const {s,p,q,h}=fixture();
  s.rolled=name!=='Alchemy';
  s.players[p].dev=[name];
  if(name==='Irrigation'||name==='Mining') s.board.hexes[h].res=name==='Mining'?'ore':'wheat';
  return {s,p,q};
}
const cards=Object.entries(fixture().s.ck.decks).flatMap(([track,deck])=>[...new Set(deck)].map(name=>({track,name})));
for(const {track,name} of cards) test('Public progress event · '+name,()=>{
  const {s,p}=setup(name);
  if(name==='Printing'||name==='Constitution') {
    s.ck.queue=[];
    s.ck.decks[track].push(name);
    s.pending={type:'choice',player:p,task:{kind:'Choose a progress deck',p}};
    choose(s,c=>c.label===track);
    assert.ok(E.view(s,(p+1)%3).events.some(e=>e.drew?.points&&e.drew.name===name));
    return;
  }
  choose(s,c=>c.card===name);
  for(let i=0;i<3;i++) {
    const events=plays(s,i);
    assert.equal(events.length,1);
    const {msg,play}=events[0];
    assert.equal(play.track,track);
    assert.equal(play.p,p);
    assert.equal(play.name,name);
    assert.ok(play.result&&msg.includes(play.result)&&msg.includes(require('../public/cities.js').cardName(name)));
  }
});
for(const name of ['Commercial Harbor','Guild Dues','Wedding','Espionage','Sabotage','Taxation'])
  test(name+' follow-up is private to participants',()=>{
    const {s,p,q}=setup(name);
    choose(s,c=>c.card===name);
    if(name==='Taxation') {
      const h=s.board.hexes.findIndex((h,i)=>i!==s.robber&&h.verts.some(v=>s.buildings[v]?.owner===q));
      act(s,{type:'moveRobber',h});
      if(s.pending) act(s,{type:'steal',target:q});
    } else if(name==='Sabotage') {
      const discard=i=>{
        const res={};
        let left=s.pending.need[i];
        for(const k of E.ALL) left-=(res[k]=Math.min(left,s.players[i].res[k]));
        assert.ok(E.act(s,i,{type:'discard',res}).ok);
      };
      assert.equal(Object.keys(s.pending.need).length,2);
      const first=Object.keys(s.pending.need).map(Number).find(i=>i!==q);
      discard(first);
      assert.equal(s.pending.need[first],undefined);
      assert.equal(Object.keys(s.pending.need).length,1);
      discard(E.actor(s));
      assert.equal(s.pending,null);
    } else choose(s,c=>c.label!=='Pass');
    const [event]=plays(s,q);
    assert.ok(event.play.item);
    for(let i=0;i<3;i++) {
      const [visible]=plays(s,i);
      assert.equal(visible.play.follow,true);
      assert.equal(visible.play.name,name);
      if([event.play.from,event.play.to].includes(i)) assert.equal(visible.play.item,event.play.item);
      else {
        assert.equal(visible.play.item,undefined);
        assert.equal(visible.play.back,undefined);
        assert.ok(!visible.msg.includes(event.play.item));
      }
    }
  });
test('Road positions, second promotion and replacement carry their card identity',()=>{
  for(const name of ['Road Building','Smithing','Treason']) {
    const {s,p,q}=setup(name);
    choose(s,c=>c.card===name);
    if(name==='Road Building') act(s,{type:'buildRoad',e:E.legalRoads(s,p)[0]});
    else choose(s,()=>true);
    const [event]=plays(s,q);
    assert.equal(event.play.name,name);
    assert.ok(Number.isInteger(event.play.target));
    if(name==='Treason') {
      assert.ok(event.play.removed);
      choose(s,()=>true);
      assert.equal(plays(s,q)[0].play.name,name);
    }
  }
});
