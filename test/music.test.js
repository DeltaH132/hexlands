const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const script=fs.readFileSync(require.resolve('../public/music.js'),'utf8');

function mixer(localStorage,fetch){
  const rows=[];
  const document={
    addEventListener(){},
    getElementById(){return {append:row=>rows.push(row)}},
    createElement(){
      const input={get valueAsNumber(){return +this.value}};
      const controls={input,button:{setAttribute(){}},output:{}};
      return {...controls,querySelector:key=>controls[key]};
    }
  };
  const window={};
  vm.runInNewContext(script,{document,window,localStorage,fetch});
  const context={createGain:()=>({context,connect(){},gain:{setTargetAtTime(v){this.value=v}}})};
  return {audio:window.GameAudio,rows,cue:window.GameAudio.cue,gain:(name,scale)=>window.GameAudio.route(context,name,scale).gain};
}

test('volume changes reach the correct buses and remember mute separately',()=>{
  const data=new Map(), storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const {rows,gain}=mixer(storage);
  const sea=gain('Ambience',.15), music=gain('Music'), fx=gain('Effects');
  assert.deepEqual([music.value,sea.value,fx.value],[.5,.105,1]);
  rows[1].input.value='20';
  rows[1].input.oninput();
  assert.equal(sea.value,.03);
  rows[1].button.onclick();
  assert.deepEqual([music.value,sea.value,fx.value],[.5,0,1]);
  const restored=mixer(storage), bus=restored.gain('Ambience');
  assert.equal(bus.value,0);
  restored.rows[1].button.onclick();
  assert.equal(bus.value,.2);
});

test('blocked storage still permits live volume control',()=>{
  const {rows,gain}=mixer(null);
  const music=gain('Music');
  rows[0].button.onclick();
  assert.equal(music.value,0);
});

const {cue}=mixer(null);
function views(){
  const a={seq:10,me:0,players:[{vp:4,resCount:5},{vp:4,resCount:2}],
    buildings:{1:{owner:0,type:'city',wall:true}},events:[],robber:0,
    board:{hexes:[{}, {verts:[1]}, {edges:[3]}]},
    ck:{units:{2:{owner:0}}},roads:{3:0},sea:{pirate:0,ships:{3:0}}};
  return [a,{...structuredClone(a),seq:11}];
}
test('one public point cue, quieter for rivals, overridden by a personal loss',()=>{
  const [a,b]=views();
  b.players[1].vp+=2;
  assert.equal(cue(a,b),'other');
  b.players[0].vp++;
  assert.equal(cue(a,b),'good');
  a.longestRoad=0;
  b.longestRoad=1;
  assert.equal(cue(a,b),'bad');
});
test('skip initial, duplicate, skipped, stale, spectator and seat-changing views',()=>{
  const [a,b]=views();
  b.players[0].vp++;
  for(const prev of [null,b,{...a,seq:8},{...a,seq:12},{...a,me:1}])
    assert.equal(cue(prev,b),undefined);
  assert.equal(cue({...a,me:-1},{...b,me:-1}),undefined);
});
test('personal losses are scoped to the affected seat',()=>{
  for(const change of [
    (a,b)=>b.robber=1,
    (a,b)=>b.sea.pirate=2,
    (a,b)=>b.pending={type:'discard',need:{0:2}},
    (a,b)=>delete b.ck.units[2],
    (a,b)=>delete b.buildings[1].wall,
    (a,b)=>b.buildings[1].type='settlement',
    (a,b)=>a.largestArmy=0,
    (a,b)=>b.events.push({seq:11,steal:{from:0,to:1}}),
    (a,b)=>{b.events.push({seq:11,monopoly:true});b.players[0].resCount--}
  ]){
    const [a,b]=views();
    change(a,b);
    assert.equal(cue(a,b),'bad',String(change));
    a.me=b.me=1;
    assert.equal(cue(a,b),undefined,String(change));
  }
});
test('only new hostile progress effects count, with no repeat for follow-up payments',()=>{
  for(const play of [
    {name:'Wedding',peers:[0]}, {name:'Sabotage',peers:[0]},
    {name:'Commercial Harbor',peer:0}, {name:'Diplomacy',peer:0},
    {name:'Guild Dues',peer:0}, {name:'Espionage',from:0,follow:true},
    {name:'Resource Monopoly',gifts:[{from:0,count:2}]},
    {name:'Trade Monopoly',gifts:[{from:0,count:1}]}
  ]){
    const [a,b]=views();
    b.events=[{seq:11,play:{p:1,...play}}];
    assert.equal(cue(a,b),'bad',play.name);
    b.events[0].seq=10;
    assert.equal(cue(a,b),undefined);
  }
  const [a,b]=views();
  b.events=[{seq:11,play:{p:1,name:'Wedding',follow:true,from:0}}];
  assert.equal(cue(a,b),undefined);
});

test('TV combines all seats into one full-volume cue and setbacks take priority',()=>{
  const [a,b]=views();
  for(const v of [a,b]){v.spectator=true;v.me=-1;}
  b.players[1].vp++;
  assert.equal(cue(a,b),'good');
  b.events.push({seq:b.seq,steal:{from:0,to:1}});
  assert.equal(cue(a,b),'bad');
  assert.equal(cue(b,b),undefined);
  b.events=[];
  b.pending={type:'discard',need:{1:2}};
  assert.equal(cue(a,b),'bad');
});

test('live board effects distinguish builds, moves, promotions, lost metros and rolls',async()=>{
  const {audio}=mixer(null,async url=>({ok:true,arrayBuffer:()=>url}));
  const played=[];
  const ctx={
    state:'running',decodeAudioData:url=>url,
    createGain:()=>({gain:{},connect(){}}),
    createBiquadFilter:()=>({frequency:{},connect(){}}),
    createBufferSource:()=>({playbackRate:{value:1},connect:n=>n,start(){
      played.push([this.buffer.split('/').pop().split('.')[0],this.playbackRate.value]);
    }})
  };
  audio.prepare(ctx,{context:ctx});
  const old={seq:1,phase:'main',buildings:{},roads:{},ck:{units:{}},sea:{ships:{}}};
  const next={...old,seq:2};
  audio.notify(null,next);
  audio.notify(next,next);
  audio.notify(old,{...next,buildings:{1:{type:'settlement'}}});
  audio.notify(old,{...next,roads:{1:0}});
  audio.notify(old,{...next,roads:{1:0},sea:{ships:{1:0}}});
  const unit={owner:0,rank:1};
  const knight={...old,ck:{units:{1:unit}}};
  audio.notify(old,{...knight,seq:2});
  audio.notify(knight,{...next,ck:{units:{2:unit}}});
  audio.notify(knight,{...next,ck:{units:{1:{...unit,rank:2}}}});
  const city={type:'city',owner:0},metro={...city,metro:'Science'};
  audio.notify(old,{...next,buildings:{1:city}});
  audio.notify({...old,buildings:{1:city}},{...next,buildings:{1:{...city,wall:true}}});
  audio.notify({...old,me:0,players:[{}],buildings:{1:metro,2:city}},
    {...next,me:0,players:[{}],buildings:{1:city,2:{...metro,owner:1}},events:[]});
  audio.notify(old,{...next,rolled:true,dice:[1,2]});
  await new Promise(resolve=>setImmediate(resolve));
  const names=played.map(([name])=>name).sort();
  assert.match(names.shift(),/^dice[0-3]$/);
  assert.deepEqual(names,['hammer','hammer','hammer','metro','promote','smash','splash','stack']);
  assert.equal(played.find(([name])=>name==='metro')[1],.76);

  played.length=0;
  const previous={...old,me:0,current:0,turnNo:2,players:[{resCount:1}],ck:{raids:0}};
  const moved={...next,me:0,current:1,turnNo:3,players:[{resCount:10}],events:[],
    robber:1,board:{hexes:[{edges:[]},{verts:[]}]},ck:{raids:1},sea:{pirate:0,ships:{}}};
  audio.notify(previous,moved);
  audio.notify(moved,moved);
  audio.victory();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(played.map(([name])=>name).sort(),
    ['alarm','cannon','card','card','card','card','end','robber','splash','win']);
});
