const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const {scheduler}=require('../shared/ai/scheduler');
const game=(n,opts)=>E.createGame(Array.from({length:n},(_,i)=>'Seat '+i),opts);
const main=n=>Object.assign(game(n),{phase:'main',rolled:true,turnNo:1});
function play(s,type,details={}) {
  const result=E.act(s,s.current,{type,...details});
  assert.ok(result.ok,result.error);
}

for(const n of [5,6]) {
  test('Grand Isle setup and partner rotation for '+n,()=>{
    const s=main(n), order=s.players.map((_,i)=>i);
    assert.deepEqual(s.setup.order,[...order,...order.reverse()]);
    for(let i=0;i<n;i++){
      assert.equal(s.current,i);
      assert.equal(E.activeSeat(E.spectate(s)),i);
      s.rolled=true;
      play(s,'endTurn');
      assert.equal(s.current,(i+3)%n);
      assert.equal(E.spectate(s).partner,true);
      assert.equal(E.activeSeat(E.spectate(s)),i);
      assert.equal(s.turnNo,i+1);
      assert.equal(s.rolled,true);
      play(s,'endTurn');
      assert.equal(s.rolled,false);
      assert.equal(s.partner,false);
    }
    assert.equal(s.current,0);
  });
}
test('Grand Isle supplies, harbors and independent hot numbers',()=>{
  for(let i=0;i<100;i++){
    const s=game(6,i?{}:{rng:()=>0}),{hexes,edges,ports}=s.board;
    assert.equal(hexes.length,30);
    assert.equal(hexes.filter(h=>h.res==='desert').length,2);
    assert.equal(hexes.filter(h=>h.num).length,28);
    assert.equal(ports.length,11);
    assert.equal(new Set(ports.flatMap(p=>edges[p.edge].v)).size,22);
    for(const e of edges)assert.ok(e.hexes.filter(j=>[6,8].includes(hexes[j].num)).length<2);
    assert.equal(s.devDeck.length,34);
    assert.deepEqual(Object.values(s.bank),Array(5).fill(24));
  }
  for(const opts of [{mode:'sea'},{mode:'cities'},{map:'duel'}])assert.throws(()=>game(5,opts));
  assert.throws(()=>game(7));
});
test('one negotiation at a time and bank-only partner trading',()=>{
  const s=main(6),offer={type:'offerTrade',give:{wood:1},get:{ore:1}};
  s.players[0].res.wood=s.players[3].res.wood=5;
  play(s,'offerTrade',offer);
  for(const seat of [0,1]) assert.equal(E.act(s,seat,offer).ok,false);
  play(s,'cancelTrade',{offerId:s.trade.id});
  play(s,'endTurn');
  assert.equal(E.act(s,3,offer).ok,false);
  assert.equal(E.act(s,3,{type:'roll'}).ok,false);
  play(s,'bankTrade',{give:'wood',get:'ore'});
  Object.assign(s.players[3].res,{sheep:1,wheat:1});
  play(s,'buyDev');
  assert.equal(s.players[3].newDev.length,1);
});
test('only the current part wins, including on entry',()=>{
  for(const seat of [0,3]){
    const s=main(5);
    s.vpTarget=1;
    s.devDeck.push('vp');
    Object.assign(s.players[seat].res,{ore:1,wheat:1,sheep:1});
    if(seat===3) play(s,'endTurn');
    play(s,'buyDev');
    assert.equal(s.winner,seat);
    assert.equal(s.partner,seat===3);
  }
  const s=main(6);
  s.players[3].dev=Array(10).fill('vp');
  play(s,'endTurn');
  assert.equal(s.winner,3);
});
test('partner bot and stand-in finish quickly, human gets an idle deadline',()=>{
  for(const role of ['bot','standIn','human']){
    const s=main(6), room={state:s,players:s.players.map(()=>({}))};
    if(role!=='human')room.players[3][role]={difficulty:'normal',personality:'builder'};
    let wake,delay;
    const schedule=scheduler(new Map([[room.code,room]]),()=>{},{
      setTimeout(fn,ms){wake=fn;delay=ms;return 1}
    });
    play(s,'endTurn');
    schedule(room,'endTurn');
    assert.equal(delay,role==='human'?45000:70);
    wake();
    assert.equal(s.current,1);
    assert.equal(s.rolled,false);
  }
});

test('partner has a separate card allowance only after the active part',()=>{
  const s=main(6);
  s.players[3].dev.push('yearOfPlenty','monopoly');
  const action={type:'playDev',card:'yearOfPlenty',r1:'wood',r2:'brick'};
  s.rolled=false;
  assert.equal(E.act(s,3,action).ok,false);
  s.rolled=true;
  s.devPlayed=true;
  play(s,'endTurn');
  play(s,'playDev',action);
  assert.equal(s.players[3].res.wood,1);
  assert.equal(E.act(s,3,{type:'playDev',card:'monopoly',r:'wood'}).ok,false);
});

test('all Grand Isle seats have distinct symbols and road patterns',()=>{
  const window={HexEngine:E};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../public/symbols.js'),'utf8'),{window});
  const symbols=window.SeatSymbols;
  symbols.setEnabled(true);
  const {players}=game(6);
  for(const badge of [i=>symbols.prefix(i),i=>symbols.dash(i).join(),i=>symbols.mark(i,0,0,.1)])
    assert.equal(new Set(players.map((_,i)=>badge(i))).size,6);
  assert.match(symbols.label(players,5),/Ivory/);
});

test('partner action tags reach players and TV and stop at the turn boundary',()=>{
  const s=main(6);
  s.players[3].res.wood=4;
  play(s,'endTurn');
  play(s,'bankTrade',{give:'wood',get:'ore'});
  play(s,'endTurn');
  for(const view of [E.view(s,0),E.view(s,3),E.spectate(s)]){
    assert.equal(view.events.at(-2).partner,true);
    assert.equal(view.events.at(-1).partner,undefined);
  }
});

test('saved fifth color and preferences migrate to purple',()=>{
  const s=main(6);
  s.players[4].color='#a54100';
  assert.equal(E.upgrade(s).players[4].color,'#962fa4');
  assert.deepEqual(E.seatColors(['#a54100','#962fa4']),['#962fa4',E.COLORS[0]]);
});

for(const n of [5,6]) {
  test('shuffled setup, partners and turn rotation for '+n,()=>{
    const draws=[];
    const s=game(n,{shuffleTurns:true,turnRandomInt:max=>{
      draws.push(max);
      return max===n ? 1 : max-1;
    }});
    const seats=s.players.map((_,i)=>i);
    const order=seats.slice();
    [order[1],order[n-1]]=[order[n-1],order[1]];
    assert.deepEqual(draws,seats.slice(1).reverse().map(i=>i+1));
    assert.deepEqual(s.setup.order,[...order,...order.slice().reverse()]);
    assert.deepEqual(E.turnOrder(E.spectate(s)),order);
    assert.ok(E.spectate(s).log.includes('Turn order: '+order.map(i=>'Seat '+i).join(', ')));
    Object.assign(s,{phase:'main',turnNo:1});
    for(let i=0;i<n;i++){
      assert.equal(s.current,order[i]);
      s.rolled=true;
      play(s,'endTurn');
      assert.equal(s.current,order[(i+3)%n]);
      assert.equal(E.activeSeat(E.spectate(s)),order[i]);
      play(s,'endTurn');
    }
    assert.equal(s.current,order[0]);
  });
}
