const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const {decide,step}=require('../shared/ai/bot');
const {scheduler}=require('../shared/ai/scheduler');

for(const [key,scenario] of Object.entries(E.lobbyMaps)){
  if(scenario.mode==='classic')continue;
  test('bots finish '+scenario.name+' under the ordinary engine',t=>{
    let seed=103919;
    t.mock.method(Math,'random',()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296));
    const s=E.createGame(['A','B'],{...scenario,first:0}), memory=[];
    const seen=new Set();
    while(s.phase!=='over'&&s.seq<1600){
      const p=E.actor(s);
      const a=step(s,p,p?{difficulty:'hard',personality:'trader'}:{difficulty:'normal',personality:'builder'},memory,assert.fail);
      seen.add(a.ship?'ship':a.type);
    }
    assert.equal(s.phase,'over');
    assert.ok(E.publicVP(s,s.winner)>=s.vpTarget);
    if(s.sea)assert.ok(seen.has('ship'));
    if(s.ck){
      assert.ok(seen.has('cities'));
      assert.ok(!seen.has('buyDev')&&!seen.has('playDev'));
    }
  });
}

test('forced pirate targets, gold, ship replacements and commodity-only discards use legal actions',()=>{
  const s=E.createGame(['A','B'],{mode:'sea',map:'chase',first:0});
  Object.assign(s,{phase:'main',rolled:true,turnNo:8});
  s.ck.raids=1;
  s.pending={type:'robber',only:'pirate'};
  const pirate=step(s,0,{m:0},[],assert.fail);
  assert.equal(s.board.hexes[pirate.h].res,'sea');
  s.sea.gold[1]=1;
  s.pending={type:'gold',player:1};
  assert.equal(step(s,1,{m:0},[],assert.fail).type,'gold');
  const coast=s.board.vertices.findIndex(v=>v.hexes.some(h=>s.board.hexes[h].res==='sea')&&
    v.hexes.some(h=>s.board.hexes[h].res!=='sea')&&!v.hexes.includes(s.sea.pirate));
  s.buildings[coast]={owner:0,type:'city'};
  s.pending={type:'roadBuilding',piece:'ship',left:1};
  assert.equal(step(s,0,{m:0},[],assert.fail).ship,true);
  s.players[0].res.coin=9;
  s.pending={type:'discard',need:{0:4}};
  assert.equal(step(s,0,{m:0},[],assert.fail).res.coin,4);
});

test('the scheduler resolves an off-turn expansion choice and returns control to the human',()=>{
  const s=E.createGame(['Human','Bot'],{mode:'cities',first:0});
  const task={kind:'Choose a progress deck',p:1};
  Object.assign(s,{phase:'main',rolled:true,turnNo:4,pending:{type:'choice',task,player:1,title:task.kind}});
  const room={state:s,mode:'cities',code:'CK',players:[{},{bot:{difficulty:'hard'}}]};
  const jobs=[];
  const schedule=scheduler(new Map([['CK',room]]),r=>schedule(r),{
    setTimeout(fn){jobs.push(fn);return fn}
  });
  schedule(room);
  jobs.shift()();
  assert.equal(s.pending,null);
  assert.equal(E.actor(s),0);
  assert.equal(jobs.length,0);
});

test('a bot chooses the metropolis over an ordinary improvement',()=>{
  const s=E.createGame(['A','B'],{mode:'cities',first:0});
  Object.assign(s,{phase:'main',rolled:true,turnNo:8});
  s.buildings[0]={type:'city',owner:0};
  s.players[0].levels.Science=3;
  Object.assign(s.players[0].res,{paper:4,coin:1});
  const view=E.view(s,0);
  const a=decide(view,{m:0});
  assert.equal(view.ck.choices[a.id].metro,'Science');
  assert.ok(E.act(s,0,a).ok);
  assert.equal(s.buildings[0].metro,'Science');
});
