const test=require('node:test');
const assert=require('node:assert/strict');
const K=require('../public/keybinds');

function memory(){const m=new Map();return {get:k=>m.get(k)??null,set:(k,v)=>m.set(k,v),m};}
const key=(k,mods={})=>({key:k,code:mods.code,shiftKey:!!mods.shift,ctrlKey:!!mods.ctrl,altKey:!!mods.alt,metaKey:!!mods.meta});

test('defaults cover the gameplay actions with only Space shared',()=>{
  const map=K.defaults();
  for(const id of ['roll','endTurn','build','trade','cards','chat','minimap','view','zoomIn','zoomOut','resetCamera','help','describe','card1'])
    assert.ok(map[id]?.length,id);
  assert.deepEqual(map.roll,['Space','R']);
  assert.deepEqual(map.endTurn,['Space','E']);
  const all=Object.values(map).flat().filter(k=>k!=='Space');
  assert.equal(new Set(all).size,all.length);
  for(const [id,keys] of Object.entries(map))for(const k of keys)assert.ok(K.check({map},id,k).ok);
});

test('key names keep Shift for letters and drop it for typed symbols',()=>{
  assert.equal(K.combo(key('r')),'R');
  assert.equal(K.combo(key('D',{shift:true})),'Shift+D');
  assert.equal(K.combo(key('?',{shift:true})),'?');
  assert.equal(K.combo(key('+',{shift:true})),'+');
  assert.equal(K.combo(key('!',{shift:true,code:'Digit1'})),'1');
  assert.equal(K.combo(key('k',{ctrl:true,alt:true})),'Ctrl+Alt+K');
  assert.equal(K.combo(key('Shift',{shift:true})),'');
  assert.equal(K.combo(key(' ')),'Space');
});

test('matching ignores single keys while typing or when switched off, but not modified keys',()=>{
  const prefs={map:K.defaults(),single:true};
  assert.equal(K.match(prefs,key('r')),'roll');
  assert.equal(K.match(prefs,key('r'),true),null);
  assert.equal(K.match(prefs,key('D',{shift:true})),'describe');
  assert.equal(K.match(prefs,key('!',{shift:true,code:'Digit1'})),'card1');
  prefs.single=false;
  assert.equal(K.match(prefs,key('r')),null);
  K.assign(prefs,'roll','Alt+R');
  assert.equal(K.match(prefs,key('r',{alt:true})),'roll');
  assert.equal(K.match(prefs,key('r',{alt:true}),true),null);
});

test('rebinding detects conflicts, unbinds the old action and refuses reserved keys',()=>{
  const prefs={map:K.defaults(),single:true};
  const r=K.assign(prefs,'roll','E');
  assert.equal(r.ok,true);
  assert.equal(r.conflict,'endTurn');
  assert.deepEqual(prefs.map.roll,['E']);
  assert.deepEqual(prefs.map.endTurn,['Space']);
  assert.equal(K.match(prefs,key('e')),'roll');
  for(const bad of ['Tab','Escape','ArrowLeft','Enter','Ctrl+W','Ctrl+T','F5','Insert','CapsLock','Meta+R']){
    const res=K.assign(prefs,'trade',bad);
    assert.equal(res.ok,false,bad);
  }
  assert.deepEqual(prefs.map.trade,['T']);
  assert.equal(K.check(prefs,'roll','E').conflict,null);
});

test('preferences persist, survive bad storage and reset to defaults',()=>{
  const store=memory();
  const prefs=K.load(store);
  assert.equal(prefs.single,true);
  K.assign(prefs,'roll','Q');
  prefs.single=false;
  K.save(store,prefs);
  const again=K.load(store);
  assert.deepEqual(again.map.roll,['Q']);
  assert.equal(again.single,false);
  assert.deepEqual(again.map.trade,['T']);
  store.set(K.KEY,'{nonsense');
  assert.deepEqual(K.load(store).map,K.defaults());
  store.set(K.KEY,JSON.stringify({map:{roll:['Tab','Q'],unknown:['X']}}));
  assert.deepEqual(K.load(store).map.roll,['Q']);
  const broken={get(){throw new Error('denied')},set(){throw new Error('denied')}};
  assert.doesNotThrow(()=>K.save(broken,K.load(broken)));
  K.reset(again);
  assert.deepEqual(again.map,K.defaults());
  assert.equal(again.single,true);
});

test('single-character shortcuts are recognised for WCAG 2.1.4',()=>{
  for(const c of ['R','Shift+D','?','+','-','0','1']) assert.equal(K.single(c),true,c);
  for(const c of ['Ctrl+R','Alt+Shift+D','F2']) assert.equal(K.single(c),false,c);
});

test('Escape opens settings by default and remains reserved for cancellation after rebinding',()=>{
  const store=memory();
  const prefs=K.load(store);
  K.save(store,prefs);
  assert.equal(K.match(K.load(store),key('Escape')),'settings');
  assert.equal(K.match(prefs,key('Escape'),true),null);
  assert.ok(K.assign(prefs,'settings','Alt+S').ok);
  K.save(store,prefs);
  const saved=K.load(store);
  assert.equal(K.match(saved,key('Escape')),null);
  assert.equal(K.match(saved,key('s',{alt:true})),'settings');
  assert.equal(K.match(saved,key('s',{alt:true}),true),null);
  assert.equal(K.assign(saved,'roll','Escape').ok,false);
  K.clear(saved,'settings');
  assert.equal(K.match(saved,key('s',{alt:true})),null);
  K.reset(saved);
  assert.equal(K.match(saved,key('Escape')),'settings');
});

test('focus mode defaults to F and respects older custom bindings',()=>{
  const store=memory();
  const prefs=K.load(store);
  assert.equal(K.match(prefs,key('f')),'focusMode');
  delete prefs.map.focusMode;
  K.assign(prefs,'trade','F');
  K.save(store,prefs);
  const loaded=K.load(store);
  assert.deepEqual(loaded.map.focusMode,[]);
  assert.equal(K.match(loaded,key('f')),'trade');
});

test('focus shortcut clicks the eye once per press and respects typing and dialogs',()=>{
  const listeners=[],messages=[];
  let dialog=null,pressed=false,notify;
  const eye={
    offsetParent:{},closest:()=>null,
    addEventListener:(name,fn)=>{if(name==='focusmodechange')notify=fn;},
    click(){pressed=!pressed;notify({detail:pressed});}
  };
  const elements={game:{classList:{contains:()=>false}},modal:{classList:{contains:()=>true}},
    hand:{addEventListener(){}},revealEye:eye};
  const document={
    getElementById:id=>elements[id],
    querySelector:sel=>sel==='#revealEye'?eye:sel==='dialog[open]'?dialog:null,
    addEventListener:(name,fn)=>{if(name==='keydown')listeners.push(fn);}
  };
  const window={Keybinds:K,addEventListener(){}};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../public/access'),'utf8'),{window,document});
  const api=window.HexAccess.init({store:memory(),say:m=>messages.push(m)});
  const press=(props={})=>listeners.forEach(fn=>fn({key:'f',target:{},preventDefault(){},...props}));
  press();
  press({repeat:true});
  dialog={};
  press();
  dialog=null;
  K.assign(api.prefs(),'focusMode','Alt+K');
  press();
  press({key:'k',altKey:true,target:{tagName:'INPUT',type:'text'}});
  assert.deepEqual(messages,['Focus mode on.']);
  press({key:'k',altKey:true});
  assert.deepEqual(messages,['Focus mode on.','Focus mode off.']);
});

test('Space follows the available action and can be cleared or reassigned independently',()=>{
  const store=memory();
  store.set(K.KEY,JSON.stringify({v:1,map:{roll:['R'],endTurn:['E'],trade:['X']}}));
  const prefs=K.load(store);
  const space=id=>K.match(prefs,key(' '),false,id);
  assert.equal(space('roll'),'roll');
  assert.equal(space('endTurn'),'endTurn');
  assert.equal(space(null),null);
  assert.deepEqual(prefs.map.trade,['X']);
  assert.equal(K.assign(prefs,'trade','Space').ok,false);
  K.clear(prefs,'roll');
  assert.equal(space('roll'),null);
  assert.equal(space('endTurn'),'endTurn');
  assert.equal(K.assign(prefs,'roll','Space').conflict,null);
  assert.equal(space('roll'),'roll');
  assert.equal(space('endTurn'),'endTurn');
  prefs.single=false;
  assert.equal(space('roll'),null);
  K.assign(prefs,'roll','R');
  K.save(store,prefs);
  assert.deepEqual(K.load(store).map.roll,['R']);
});

test('turn keydown dispatches once, respects focus and menus, and waits after rolling',()=>{
  let now=0,overlay=false,action='roll',calls=[];
  const handlers={},window={Keybinds:K,addEventListener(){}};
  const game={classList:{contains:()=>false}};
  const document={
    getElementById:id=>({game,hand:{addEventListener(){}}})[id],
    addEventListener:(name,fn)=>handlers[name]??=fn,
    querySelector(sel){
      if(sel.startsWith('dialog[open]'))return overlay;
      if(sel!=='#actions [data-a='+action+']')return null;
      return {offsetParent:game,closest:()=>null,click(){
        calls.push(action);
        if(action==='roll'){ui.rolled();action='endTurn';}
      }};
    }
  };
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../public/access'),'utf8'),
    {window,document,performance:{now:()=>now}});
  const ui=window.HexAccess.init({store:memory()});
  function press(k=' ',tagName='BODY',repeat=false){
    let consumed=false;
    handlers.keydown({key:k,repeat,target:{tagName,closest:sel=>sel.includes(tagName.toLowerCase())},
      preventDefault(){consumed=true;}});
    return consumed;
  }
  assert.equal(press(' ','BUTTON'),false);
  assert.equal(press(' ','INPUT'),false);
  assert.equal(press('r','TEXTAREA'),false);
  overlay=true;
  assert.equal(press(),false);
  assert.equal(press('r'),false);
  overlay=false;
  assert.equal(press(),true);
  now=499;
  assert.equal(press(),false);
  now=500;
  assert.equal(press(' ','BODY',true),false);
  assert.equal(press('e','BODY',true),false);
  assert.equal(press(),true);
  action='endRoadBuilding';
  assert.equal(press(),false);
  assert.deepEqual(calls,['roll','endTurn']);
});
