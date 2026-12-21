const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function play(s,a,p=E.actor(s)){
  const result=E.act(s,p,a);
  assert.ok(result.ok,JSON.stringify(a)+' '+result.error);
}
function table(n=4,mode='classic'){
  const s=E.createGame(['A','B','C','D'].slice(0,n),{mode});
  for(let i=0;i<2*n;i++){
    const p=E.actor(s);
    assert.equal(p,i<n?i:2*n-i-1);
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,p)[0]});
  }
  return s;
}
for(const n of [3,4])for(const mode of ['classic','sea','cities'])test(n+' seats · '+mode+' snake setup and turn rotation',()=>{
  const s=table(n,mode);
  for(let i=0;i<n;i++){
    assert.equal(E.actor(s),i);
    assert.equal(E.publicVP(s,i),mode==='cities'?3:2);
    s.rolled=true;
    play(s,{type:'endTurn'});
  }
  assert.equal(s.current,0);
});
test('a decline keeps remaining seats eligible and the sender picks one of the seats that accept',()=>{
  const s=table();s.rolled=true;
  for(const pl of s.players)Object.assign(pl.res,{ore:2,wood:2});
  play(s,{type:'offerTrade',give:{ore:1},get:{wood:1}});
  const a={type:'respondTrade',offerId:s.trade.id,accept:true};
  play(s,{...a,accept:false},1);
  assert.deepEqual(s.trade.pending,[2,3]);
  play(s,a,1);
  play(s,a,3);
  assert.equal(s.players[0].res.wood,2);
  play(s,{...a,seat:3,replyId:s.trade.replies[3].id},0);
  assert.equal(s.players[0].res.wood,3);
  assert.equal(s.players[3].res.ore,3);
  assert.equal(E.act(s,2,a).ok,false);
});
test('addressed trades, counteroffers and delayed responses',()=>{
  const s=table();s.rolled=true;
  for(const pl of s.players)Object.assign(pl.res,{ore:2,wood:2});
  play(s,{type:'offerTrade',to:3,give:{ore:1},get:{wood:1}});
  const a={type:'respondTrade',offerId:s.trade.id,accept:true};
  assert.equal(E.actor(s),3);
  assert.equal(E.act(s,2,a).ok,false);
  play(s,{type:'counterTrade',offerId:s.trade.id,give:{wood:2},get:{ore:1}});
  assert.deepEqual(s.trade.pending,[]);
  assert.equal(E.actor(s),0);
  assert.equal(E.act(s,0,a).ok,false);
  play(s,{...a,seat:3,replyId:s.trade.replies[3].id});
  assert.equal(s.players[0].res.wood,4);
});
test('fresh point card wins immediately and hands stay private',()=>{
  const s=table();s.rolled=true;s.vpTarget=4;
  s.players[0].dev=['vp','knight'];s.devDeck.push('vp');
  s.players[1].dev=['vp'];
  Object.assign(s.players[0].res,{ore:1,sheep:1,wheat:1});
  assert.equal(E.view(s,0).players[0].totalVP,3);
  assert.equal(E.view(s,3).players[0].totalVP,undefined);
  play(s,{type:'buyDev'});
  assert.equal(s.winner,0);
  assert.equal(s.finish.reveal,2);
  assert.match(s.finish.actions.join(' '),/bought a development card/);
  assert.equal(E.view(s,3).players[0].vp,4);
  assert.deepEqual(s.players[0].dev,['knight']);
  assert.equal(E.view(s,3).players[0].dev,null);
  assert.equal(E.view(s,3).players[1].totalVP,undefined);
});
test('only tied strongest defenders draw in a four-seat raid',(t)=>{
  t.mock.method(Math,"random",()=>.22);
  const s=table(4,'cities');s.ck.ship=6;s.stack=[[2,3]];
  s.ck.units={1:{owner:1,rank:2,active:true},2:{owner:2,rank:1,active:true},3:{owner:3,rank:2,active:true}};
  play(s,{type:'roll'});
  assert.equal(s.ck.battle.defense,5);
  for(const p of [1,3]){
    assert.equal(E.actor(s),p);
    play(s,{type:'cities',seq:s.seq,id:0});
  }
  assert.equal(s.pending,null);
});
test('all opponents contribute to a commodity monopoly',()=>{
  const s=table(4,'cities');s.rolled=true;
  s.players[0].dev=['Trade Monopoly'];
  for(const pl of s.players)pl.res.coin=2;
  const choice=E.view(s,0).ck.choices.find(c=>c.label==='coin'&&c.card==='Trade Monopoly');
  play(s,{type:'cities',seq:s.seq,id:choice.id});
  assert.deepEqual(s.players.map(pl=>pl.res.coin),[5,1,1,1]);
});
test('production reports actual source tiles for each card',()=>{
  const s=table();s.stack=[[2,2]];
  s.board.hexes.forEach(h=>{if(h.res!=='desert')h.num=4;});
  play(s,{type:'roll'});
  for(const [p,cards] of s.harvest.owed.entries())for(const r of E.RES){
    const actual=s.harvest.sources.filter(x=>x.p===p&&x.r===r);
    assert.equal(actual.length,cards[r]);
    assert.ok(actual.every(x=>s.board.hexes[x.h].res===r));
  }
});
test('a seven offers the roller a choice between all adjacent rivals',()=>{
  const s=table(4), h=s.board.hexes.findIndex(tile=>tile.res!=='desert');
  s.buildings={};
  for(let i=1;i<=3;i++){
    s.buildings[s.board.hexes[h].verts[(i-1)*2]]={owner:i,type:'settlement'};
    s.players[i].res={...E.emptyRes(),wood:1};
  }
  s.stack=[[3,4]];
  play(s,{type:'roll'});
  play(s,{type:'moveRobber',h});
  assert.deepEqual(s.pending.cands,[1,2,3]);
  play(s,{type:'steal',target:3});
  assert.equal(s.players[3].res.wood,0);
  assert.equal(s.pending,null);
});
