const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../shared/engine');
const {weights,mindset} = require('../shared/ai/directives');
const {evaluate} = require('../shared/ai/evaluate');
const {decide,step,fallback} = require('../shared/ai/bot');

const game = ()=>E.createGame(['Builder','Guest'],{rng:()=>.314});
function main() {
  const s = game();
  s.phase='main';
  s.rolled=true;
  s.buildings[0]={owner:0,type:'settlement'};
  return s;
}

test('phase, blocked routes, awards, threats and discard risk change weights',()=>{
  const s = E.view(main(),0), me = s.players[0];
  const early = weights(s,'builder',false);
  Object.assign(me,{totalVP:5,roadLen:4,knights:2,resCount:7});
  s.players[1].vp=8;
  const mid = weights(s,'builder',true);
  for (const k of ['army','road','upgrade','port','disrupt']) assert.ok(mid[k]>early[k],k);
  for (const k of ['expand','diversify']) assert.ok(mid[k]<early[k],k);
});

test('zero mistakes picks the highest scoring legal spot without sampling',()=>{
  const s = E.view(game(),0);
  const random = ()=>assert.fail('unexpected randomness');
  const {spot} = evaluate(s,mindset(s,{m:0},random));
  const action = decide(s,{m:0},random);
  assert.equal(spot(action.v),Math.max(...E.legalSettlements(s,0,true).map(v=>spot(v))));
  assert.deepEqual(decide(s,{m:0},random),action);
  assert.ok(mindset(s,{m:1},()=>0).blind);
});

test('Hard saves for a city one card away while Easy buys a card',()=>{
  const s = main();
  Object.assign(s.players[0].res,{ore:2,wheat:2,sheep:1});
  const v=E.view(s,0);
  assert.equal(decide(v,{difficulty:'hard'},()=>.9).type,'endTurn');
  assert.equal(decide(v,{difficulty:'easy'},()=>.9).type,'buyDev');
  s.players[0].res.ore++;
  assert.equal(decide(E.view(s,0),{m:0}).type,'buildCity');
});

test('port exchanges reserve the resources needed for the build',()=>{
  const s=main();
  s.board.vertices[0].port={type:'brick'};
  Object.assign(s.players[0].res,{brick:2,ore:2,wheat:2});
  assert.deepEqual(decide(E.view(s,0),{m:0}),{type:'bankTrade',give:'brick',get:'ore'});
});

test('even maximum mistakes cannot feed a near-winning rival',()=>{
  const s = E.view(main(),0);
  s.players[0].res.wood=1;
  s.players[1].vp=9;
  s.trade={id:42,from:1,get:{wood:1},give:{ore:4},pending:[0]};
  assert.deepEqual(decide(s,{m:1}),{type:'respondTrade',offerId:42,accept:false});
  s.players[1].vp=2;
  assert.equal(decide(s,{m:0}).accept,true);
});

test('hidden opponent hands and deck order do not affect the decision',()=>{
  const s=main();
  s.players[0].dev=['monopoly'];
  s.players[1].res.wood=3;
  s.players[1].dev=['vp'];
  s.bank.wood-=3;
  const before=decide(E.view(s,0),{m:0});
  s.players[1].res.wood=0;
  s.players[1].res.ore=3;
  s.players[1].dev=['knight'];
  s.devDeck.reverse();
  assert.deepEqual(decide(E.view(s,0),{m:0}),before);
});

test('every Classic development action and pending choice goes through act',()=>{
  for (const card of ['knight','roadBuilding','yearOfPlenty','monopoly','vp']) {
    const s=main();
    s.players[0].dev=[card];
    s.bank.sheep--;
    s.players[1].res.sheep++;
    const play = ()=>step(s,0,{m:0},[],assert.fail);
    const a=play();
    if (card==='vp') assert.equal(E.view(s,0).players[0].totalVP,2);
    else assert.equal(a.card,card);
    for (let n=0;n<3 && s.pending;n++) play();
    assert.equal(s.pending,null);
  }
  const s=main();
  s.pending={type:'discard',need:{0:4}};
  s.players[0].res.wood=8;
  assert.ok(E.act(s,0,fallback(E.view(s,0))).ok);
  assert.equal(s.pending.type,'robber');
});

test('a counter asks the human for an additional card and resolves through act',()=>{
  const s=main();
  s.players[0].res.brick=2;
  s.players[1].res.wood=1;
  assert.ok(E.act(s,0,{type:'offerTrade',give:{brick:1},get:{wood:1}}).ok);
  const counter=step(s,1,{m:0},[],assert.fail);
  assert.equal(counter.type,'counterTrade');
  assert.equal(counter.get.brick,2);
  assert.ok(E.act(s,0,{type:'respondTrade',offerId:s.trade.id,seat:1,replyId:s.trade.replies[1].id,accept:true}).ok);
  assert.equal(s.players[1].res.brick,2);
});

test('a strategy exception is logged and a legal fallback advances setup',()=>{
  const s=game(), errors=[];
  const broken={get m(){throw Error('test failure')}};
  const action=step(s,0,broken,[],e=>errors.push(e.message));
  assert.deepEqual(errors,['test failure']);
  assert.equal(action.type,'setupSettlement');
  assert.equal(s.setup.need,'road');
});
