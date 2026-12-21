const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const stats=require('../public/leaderboard');

test('only the viewer gets hidden VP and a private total',()=>{
  const game=E.createGame(['A','B']);
  game.players[0].dev.push('vp');
  game.players[1].newDev.push('vp','vp');
  const view=E.view(game,0);
  assert.equal(view.players[1].totalVP,undefined);
  assert.equal(view.players[1].newDev,null);
  assert.equal(stats(view,0,0).privateScore,'Private · Hidden VP 1 · Total 1 VP');
  const opponent=stats(view,1,0);
  assert.equal(opponent.privateScore,'');
  assert.equal(opponent.publicVP,0);
  Object.assign(view.players[1],{totalVP:2,newDev:['vp','vp']});
  assert.deepEqual(stats(view,1,0),opponent);
});

test('mode awards use public counters and never name cards',()=>{
  const cities=E.createGame(['A','B'],{mode:'cities'});
  cities.players[1].defender=2;
  cities.ck.merchant={p:1,h:0};
  const view=E.view(cities,0);
  view.players[1].metro=['Trade'];
  const row=stats(view,1,0);
  assert.deepEqual(row.awards,['Defender × 2','Trader','Trade metropolis']);
  assert.ok(row.stats.includes('Progress 0'));
  assert.ok(row.stats.includes('Strength 0'));

  const sea=E.createGame(['A','B'],{mode:'sea',map:'chase'});
  sea.players[1].landings.push(1);
  assert.deepEqual(stats(E.view(sea,0),1,0).awards,['Island landings × 1']);
  for(const game of [E.createGame(['A','B'],{map:'duel'}),E.createGame(['A','B','C','D','E','F'])]){
    game.longestRoad=0;
    game.largestArmy=0;
    assert.deepEqual(stats(E.view(game,1),0,1).awards,['Longest Route','Strongest Guard']);
  }
});
