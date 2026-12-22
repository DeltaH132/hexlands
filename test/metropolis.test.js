// Metropolis placement: the player who earns one picks which of their cities holds it.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function play(s,a,p=E.actor(s)) {
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error);
}
function game() {
  const s=E.createGame(['Red','Blue'],{mode:'cities'});
  for(let i=0;i<4;i++) {
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  s.rolled=true;
  return s;
}
const citiesOf=(s,p)=>Object.keys(s.buildings).map(Number).filter(v=>s.buildings[v].owner===p&&s.buildings[v].type==='city');
// Turn player p's settlement into a second city.
function secondCity(s,p) {
  const v=Object.keys(s.buildings).map(Number).find(v=>s.buildings[v].owner===p&&s.buildings[v].type==='settlement');
  s.buildings[v]={owner:p,type:'city'};
  return v;
}
const orders=(s,label,p=E.actor(s))=>E.view(s,p).ck.choices.filter(c=>c.label===label&&c.card==null);
const metroAt=(s,k)=>Object.keys(s.buildings).map(Number).filter(v=>s.buildings[v].metro===k);
const lastLines=(s,n=3)=>s.log.slice(-n).map(l=>l.msg);

test('first to level 4 picks which of their cities gets the metropolis',()=>{
  const s=game();
  const extra=secondCity(s,0);
  s.players[0].levels.Science=3;s.players[0].res.paper=4;
  const picks=orders(s,'Science · level 4');
  assert.deepEqual(picks.map(c=>c.target).sort(),citiesOf(s,0).sort());
  assert.equal(picks.length,2);
  for(const c of picks) {
    assert.equal(c.metro,'Science');
    assert.equal(c.prompt,'Pick a city for your Science Kingdom');
    assert.match(c.detail,/pick a city/);
  }
  const vp=E.view(s,0).players[0].vp;
  play(s,{type:'cities',seq:s.seq,id:picks.find(c=>c.target===extra).id});
  assert.deepEqual(metroAt(s,'Science'),[extra]);
  assert.equal(E.view(s,0).players[0].vp,vp+2);
  const line=s.log.at(-1);
  assert.equal(line.msg,'Red builds the Science Kingdom (+2 VP).');
  assert.equal(line.only,undefined,'everyone sees it');
  assert.deepEqual(line.metro,{p:0,track:'Science',v:extra,from:null,auto:false});
  // Everyone's view carries the line and the board marker.
  const rival=E.view(s,1);
  assert.equal(rival.buildings[extra].metro,'Science');
  assert.ok(rival.events.some(l=>l.msg===line.msg&&l.metro?.v===extra));
});

test('a single free city is used without asking and the log says so',()=>{
  const s=game();
  const [only]=citiesOf(s,0);
  s.players[0].levels.Trade=3;s.players[0].res.cloth=4;
  const picks=orders(s,'Trade · level 4');
  assert.equal(picks.length,1);
  assert.equal(picks[0].target,only);
  assert.match(picks[0].detail,/only free city/);
  play(s,{type:'cities',seq:s.seq,id:picks[0].id});
  assert.equal(s.buildings[only].metro,'Trade');
  assert.equal(s.log.at(-1).msg,'Red builds the Trade Kingdom (+2 VP) on their only free city.');
  assert.equal(s.log.at(-1).metro.auto,true);
});

test('a city already holding a metropolis cannot take a second one',()=>{
  const s=game();
  const [only]=citiesOf(s,0);
  s.buildings[only].metro='Trade';s.players[0].levels.Trade=4;
  s.players[0].levels.Politics=3;s.players[0].res.coin=9;
  assert.equal(orders(s,'Politics · level 4').length,0);
  const next=E.view(s,0).ck.status[0].levels.find(t=>t.track==='Politics').next;
  assert.equal(next.blocked,'metroCity');
  // A second city opens the way, and only that city is offered.
  const extra=secondCity(s,0);
  const picks=orders(s,'Politics · level 4');
  assert.deepEqual(picks.map(c=>c.target),[extra]);
});

test('reaching level 5 first takes the metropolis and the taker picks their city',()=>{
  const s=game();
  const [held]=citiesOf(s,0);
  s.buildings[held].metro='Politics';s.players[0].levels.Politics=4;
  play(s,{type:'endTurn'});s.rolled=true;
  const blue=s.players[1];
  const second=secondCity(s,1);
  blue.levels.Politics=4;blue.res.coin=5;
  const picks=orders(s,'Politics · level 5');
  assert.equal(picks.length,2);
  assert.ok(picks.every(c=>c.from===0&&c.prompt==='Pick a city for your Politics Kingdom'));
  play(s,{type:'cities',seq:s.seq,id:picks.find(c=>c.target===second).id});
  assert.equal(s.buildings[held].metro,undefined);
  assert.deepEqual(metroAt(s,'Politics'),[second]);
  assert.equal(s.log.at(-1).msg,'Blue takes the Politics Kingdom from Red (+2 VP).');
  assert.deepEqual(s.log.at(-1).metro,{p:1,track:'Politics',v:second,from:0,auto:false});
  assert.ok(lastLines(s).includes('Blue · Politics · level 5'));
});

test('a rival level with the holder cannot take the metropolis at level 4',()=>{
  const s=game();
  const [held]=citiesOf(s,0);
  s.buildings[held].metro='Science';s.players[0].levels.Science=4;
  play(s,{type:'endTurn'});s.rolled=true;
  s.players[1].levels.Science=3;s.players[1].res.paper=4;
  const picks=orders(s,'Science · level 4');
  assert.equal(picks.length,1);
  assert.equal(picks[0].target,null);
  assert.equal(picks[0].metro,undefined);
  play(s,{type:'cities',seq:s.seq,id:picks[0].id});
  assert.equal(s.buildings[held].metro,'Science');
});

test('a saved game with metropolises already placed restores and plays on',()=>{
  const s=game();
  const extra=secondCity(s,0);
  const [first]=citiesOf(s,0).filter(v=>v!==extra);
  s.buildings[first].metro='Trade';s.players[0].levels.Trade=4;
  s.players[0].levels.Science=3;s.players[0].res.paper=4;
  // Round trip through JSON as rooms.json does, then the server's upgrade step.
  const r=E.upgrade(JSON.parse(JSON.stringify(s)));
  const v=E.view(r,0);
  assert.equal(v.buildings[first].metro,'Trade');
  assert.deepEqual(v.players[0].metro,['Trade']);
  assert.equal(v.players[0].vp,E.view(s,0).players[0].vp);
  // The restored game offers only the free city for the next metropolis.
  const picks=orders(r,'Science · level 4');
  assert.deepEqual(picks.map(c=>c.target),[extra]);
  play(r,{type:'cities',seq:r.seq,id:picks[0].id});
  assert.equal(r.buildings[extra].metro,'Science');
  assert.equal(r.buildings[first].metro,'Trade');
  assert.match(r.log.at(-1).msg,/only free city/);
});

test('public metropolis changes distinguish gains and transfers without replay',()=>{
  const detect=require('../public/announcements').metropolisChanges();
  const buildings={0:{owner:0},3:{owner:1}},view={ck:{},buildings};
  assert.deepEqual(detect(view,false),[]);
  buildings[0].metro='Science';
  assert.deepEqual(detect(view,true),[{owner:0,id:0,track:'Science',old:undefined}]);
  assert.deepEqual(detect(view,true),[]);
  delete buildings[0].metro;
  buildings[3].metro='Science';
  assert.deepEqual(detect(view,true),[{owner:1,id:3,track:'Science',old:{owner:0,id:0}}]);
  buildings[0].metro='Trade';
  assert.deepEqual(detect(view,false),[]);
  assert.deepEqual(detect(view,true),[]);
  assert.deepEqual(require('../public/announcements').metropolisChanges()(view,false),[]);
});

test('saved awards use Kingdom in player, TV and replay text while preserving names',()=>{
  const s=game();
  s.log=[
    {msg:'Red builds the Trade metropolis (+2 VP) on their only free city.'},
    {msg:'Blue takes the Trade metropolis from Red (+2 VP).'},
    {msg:'Metropolis rolled 7.'}
  ];
  s.chronicle={frames:[{events:s.log.map(e=>e.msg)}]};
  E.upgrade(s);
  const expected=['Red builds the Trade Kingdom (+2 VP) on their only free city.',
    'Blue takes the Trade Kingdom from Red (+2 VP).','Metropolis rolled 7.'];
  assert.deepEqual(E.view(s,0).log,expected);
  assert.deepEqual(E.spectate(s).log,expected);
  assert.deepEqual(s.chronicle.frames[0].events,expected);
});
