const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../shared/engine');
const tableAnnouncements=require('../public/announcements');

function listen(){
  const messages=[];
  const update=tableAnnouncements({set textContent(value){messages.push(value)}});
  return {messages,update};
}

test('the waiting roster ignores identical broadcasts and reflects arrivals and departures',()=>{
  const {messages,update}=listen();
  const players=[{name:'Sol',online:true}];
  update(null,players);
  update(null,structuredClone(players));
  update(null,[...players,{name:'Sky',bot:true}]);
  update(null,players);
  assert.deepEqual(messages,['Seated: Sol.','Seated: Sol, Sky (computer).','Seated: Sol.']);
});

test('seat and TV announce rolls once, skipping old events and private steals',()=>{
  for(const mode of ['classic','cities']){
    const s=E.createGame(['Sky','River'],{first:0,mode});
    Object.assign(s,{phase:'main',turnNo:1,current:0});
    const seat=listen(),tv=listen();
    seat.update(E.view(s,1));
    tv.update(E.spectate(s));
    assert.ok(E.act(s,0,{type:'roll'}).ok);
    const total=s.dice[0]+s.dice[1];
    s.log.push({seq:s.seq,msg:'Secret ore',steal:{to:0,from:1},only:[0,1],announce:true});
    for(const [listener,v] of [[seat,E.view(s,1)],[tv,E.spectate(s)]]){
      listener.update(v);
      listener.update(v);
      assert.deepEqual(listener.messages,['Sky rolled '+total+'.']);
      const joined=listen();
      joined.update(v);
      assert.deepEqual(joined.messages,[]);
    }
  }
});

test('public trade results name the actor and survive retransmission',()=>{
  for(const outcome of ['accept','decline','withdraw']){
    const s=E.createGame(['Sol','River'],{first:0});
    Object.assign(s,{phase:'main',turnNo:1,current:0,rolled:true});
    s.players[0].res.wood=s.players[1].res.ore=1;
    const {messages,update}=listen();
    update(E.spectate(s));
    assert.ok(E.act(s,0,{type:'offerTrade',give:{wood:1},get:{ore:1}}).ok);
    const offerId=s.trade.id;
    assert.ok((outcome==='withdraw'?E.act(s,0,{type:'cancelTrade',offerId}):
      E.act(s,1,{type:'respondTrade',offerId,accept:outcome==='accept'})).ok);
    if(outcome==='accept') {
      update(E.spectate(s));
      assert.equal(messages.length,0);
      assert.ok(E.act(s,0,{type:'respondTrade',offerId,accept:true,partner:1,revision:s.seq}).ok);
    }
    update(E.spectate(s));
    update(E.spectate(s));
    assert.equal(messages.length,1);
    assert.match(messages[0],{accept:/^River accepted Sol/,decline:/^River declined/,withdraw:/^Sol withdrew/}[outcome]);
  }
});

test('a result arriving during a modal is announced once after it closes',()=>{
  let modal=true,close;
  const channel={ownerDocument:{
    addEventListener(type,listener){assert.equal(type,'close');close=listener},
    querySelector(){return modal}
  }};
  const update=tableAnnouncements(channel);
  update({seq:0,events:[]});
  const view={seq:1,events:[{seq:1,msg:'Sky declined the trade.',announce:true}]};
  update(view);
  update(view);
  assert.equal(channel.textContent,undefined);
  modal=false;
  close();
  assert.equal(channel.textContent,'Sky declined the trade.');
});
