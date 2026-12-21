const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const main=(opts={})=>{
  const s=E.createGame(['A','B'],{first:0,rng:()=>.33,...opts});
  Object.assign(s,{phase:'main',turnNo:1,current:0});
  return s;
};
const play=(s,p,type,opts={})=>{
  const result=E.act(s,p,{type,...opts});
  assert.ok(result.ok,result.error);
};
test('production uses paid cards, pre-roll odds and independent blocked totals',()=>{
  for(const blocked of [false,true]){
    const s=main();
    const h=s.board.hexes.findIndex(x=>x.num===6),v=s.board.hexes[h].verts[0];
    s.buildings[v]={owner:0,type:'city'};
    if(blocked)s.robber=h;
    s.stack=[[2,4]];
    const expected=s.board.vertices[v].hexes.reduce((n,i)=>{
      const num=s.board.hexes[i].num;
      return n+(i===s.robber||!num?0:2*(6-Math.abs(7-num))/36);
    },0);
    play(s,0,'roll');
    const row=s.chronicle.stats[0];
    assert.equal(row.expected,expected);
    assert.equal(row.made,E.sumRes(s.harvest.owed[0]));
    assert.equal(row.sites[v]||0,row.made);
    assert.equal(row.blocked,blocked?2:0);
    assert.equal(E.view(s,0).chronicle,undefined);
    assert.deepEqual(E.upgrade(JSON.parse(JSON.stringify(s))).chronicle,JSON.parse(JSON.stringify(s.chronicle)));
  }
});
test('a deal counts once on both sides, rejected actions do not change totals',()=>{
  const s=main();s.rolled=true;
  s.players[0].res.brick=2;s.players[1].res.wheat=1;
  play(s,0,'offerTrade',{give:{brick:2},get:{wheat:1}});
  const before=JSON.stringify(s.chronicle);
  assert.equal(E.act(s,1,{type:'respondTrade',accept:true,offerId:999}).ok,false);
  assert.equal(JSON.stringify(s.chronicle),before);
  play(s,1,'respondTrade',{offerId:s.trade.id,accept:true});
  assert.deepEqual(s.chronicle.stats.map(r=>r.deals),[0,0]);
  play(s,0,'respondTrade',{offerId:s.trade.id,seat:1,replyId:s.trade.replies[1].id,accept:true});
  assert.deepEqual(s.chronicle.stats.map(r=>[r.deals,r.received-r.paid]),[[1,-1],[1,1]]);
});
test('target and theft counts are deduplicated across private logs',()=>{
  const s=main(),h=s.board.hexes.findIndex(t=>t.num);
  s.pending={type:'robber'};s.rolled=true;
  for(const v of s.board.hexes[h].verts.slice(0,2))s.buildings[v]={owner:1,type:'settlement'};
  s.players[1].res.ore=1;
  play(s,0,'moveRobber',{h});
  const r=s.chronicle.stats[1];
  assert.equal(r.stolen,1);assert.equal(r.targets,1);
  assert.ok(!JSON.stringify(s.chronicle).includes('ore'));
});
test('the report exposes only public VP and the last board to both seats',()=>{
  const s=main({vpTarget:2});s.rolled=true;
  s.players[1].dev=['vp'];
  s.buildings[0]={owner:0,type:'settlement'};
  Object.assign(s.players[0].res,{wheat:2,ore:3});
  play(s,0,'buildCity',{v:0});
  assert.equal(s.phase,'over');
  const book=E.view(s,0).chronicle;
  assert.deepEqual(book,E.view(s,1).chronicle);
  assert.deepEqual(book.frames.at(-1).points,[2,0]);
  assert.deepEqual(book.frames.at(-1).homes,[[0,0,2]]);
});
test('quiet turns retain the roll and public actions without private draws',()=>{
  const s=main();
  s.stack=[[2,4],[3,2]];
  Object.assign(s.players[0].res,{sheep:1,wheat:1,ore:1});
  play(s,0,'roll');
  play(s,0,'buyDev');
  play(s,0,'endTurn');
  play(s,1,'roll');
  const rolls=s.chronicle.frames.filter(f=>f.roll);
  assert.deepEqual(rolls.map(f=>[f.turn,f.player,f.roll]),[[1,0,5],[2,1,6]]);
  assert.match(rolls[0].events.join(' '),/bought a development card/);
  assert.doesNotMatch(JSON.stringify(rolls),/You drew/);
});
