const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
function doMove(s,a,p=E.actor(s)){
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error+' '+JSON.stringify(a));
}
function table(mode='classic',players=['Red','Blue']){
  const s=E.createGame(players,{mode,map:'horizon'});
  while(s.phase==='setup'){
    const v=E.legalSettlements(s,s.current,true).find(v=>!s.sea||s.board.vertices[v].edges.some(e=>{
      const {hexes}=s.board.edges[e];
      return !hexes.includes(s.sea.pirate)&&hexes.some(h=>s.board.hexes[h].res==='sea');
    }));
    doMove(s,{type:'setupSettlement',v});
    const ship=!!s.sea;
    doMove(s,{type:'setupRoad',ship,e:(ship?E.legalShips:E.legalRoads)(s,s.current)[0]});
  }
  return s;
}
for(const mode of ['classic','cities','sea'])test(mode+': roll is the only option at the start of a plain turn',()=>{
  const s=table(mode),p=s.current;
  assert.equal(E.rollOnly(s,p),true);
  assert.equal(E.view(s,p).rollOnly,true);
  for(let q=0;q<s.players.length;q++) if(q!==p){
    assert.equal(E.rollOnly(s,q),false,'only the current player gets the prompt');
    assert.equal(E.view(s,q).rollOnly,false);
  }
  s.rolled=true;
  assert.equal(E.rollOnly(s,p),false,'not after rolling');
  s.rolled=false;s.pending={type:'robber'};
  assert.equal(E.rollOnly(s,p),false,'not while something is pending');
});
for(const mode of ['classic','sea'])test(mode+': a playable development card keeps the normal controls',()=>{
  const s=table(mode),p=s.current,pl=s.players[p];
  for(const card of ['knight','yearOfPlenty','monopoly','roadBuilding']){
    pl.dev=[card];
    assert.equal(E.rollOnly(s,p),false,card+' can be played before rolling');
  }
  pl.dev=['vp'];
  assert.equal(E.rollOnly(s,p),true,'victory point cards are not played');
  pl.dev=[];pl.newDev=['knight'];
  assert.equal(E.rollOnly(s,p),true,'cards bought this turn cannot be played');
  pl.dev=['knight'];s.devPlayed=true;
  assert.equal(E.rollOnly(s,p),true,'one development card per turn');
});
test('classic: road crew with nowhere to build does not count',()=>{
  const s=table('classic'),p=s.current;
  s.players[p].dev=['roadBuilding'];s.players[p].pieces.road=0;
  assert.equal(E.rollOnly(s,p),true);
});
test('cities: Alchemy before rolling keeps the normal controls',()=>{
  const s=table('cities'),p=s.current,pl=s.players[p];
  pl.dev=['Alchemy'];
  assert.equal(E.rollOnly(s,p),false);
  pl.dev=['Crane','Merchant'];
  assert.equal(E.rollOnly(s,p),true,'other progress cards wait until after the roll');
});
test('party table: only the seat whose turn it is sees the prompt',()=>{
  const s=table('classic',['A','B','C','D']);
  const seen=s.players.map((_,i)=>E.view(s,i).rollOnly);
  assert.deepEqual(seen,s.players.map((_,i)=>i===s.current));
});

const RP=require('../public/rollPrompt');
for(const mode of ['classic','sea','cities'])test(mode+': prompt lists only distinct legal cards for the active seat',()=>{
  const s=table(mode),p=s.current,pl=s.players[p];
  const cards=()=>E.view(s,p).preRollCards;
  assert.deepEqual(cards(),[]);
  if(mode==='cities'){
    pl.dev=['Crane','Alchemy','Alchemy'];
    assert.deepEqual(cards(),['Alchemy']);
  }else{
    pl.dev=['vp','knight','knight','roadBuilding','yearOfPlenty','monopoly'];
    assert.deepEqual(cards(),['knight','roadBuilding','yearOfPlenty','monopoly']);
    for(const r of E.RES)s.bank[r]=0;
    assert.ok(!cards().includes('yearOfPlenty'));
    pl.dev=['knight'];pl.newDev=['monopoly'];
    assert.deepEqual(cards(),['knight']);
    s.devPlayed=true;
    assert.deepEqual(cards(),[]);
    s.devPlayed=false;
  }
  assert.equal(RP.shouldShow({view:E.view(s,p),me:p}),true);
  assert.deepEqual(E.view(s,1-p).preRollCards,[]);
  s.rolled=true;
  assert.deepEqual(cards(),[]);
});
