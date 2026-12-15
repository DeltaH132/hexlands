const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../shared/engine');
const RP=require('../public/rollPrompt');

function cities(){
  const s=E.createGame(['Hatt','Huss'],{mode:'cities',map:'horizon'});
  while(s.phase==='setup'){
    E.act(s,s.current,{type:'setupSettlement',v:E.legalSettlements(s,s.current,true)[0]});
    E.act(s,s.current,{type:'setupRoad',e:E.legalRoads(s,s.current)[0]});
  }
  return s;
}
const base=(view,me)=>({view,me,build:null,rolling:false,rollAsked:null,passOpen:false});

test('shows for the seat to roll, and only that seat',()=>{
  const s=cities(),p=s.current,q=1-p;
  assert.equal(RP.shouldShow(base(E.view(s,p),p)),true);
  assert.equal(RP.shouldShow(base(E.view(s,q),q)),false);
});
test('a restored room shows it again after a reload: nothing carried in the tab blocks it',()=>{
  const s=cities(),p=s.current;
  const restored=JSON.parse(JSON.stringify(s)); // what rooms.json gives back after a restart
  assert.equal(RP.shouldShow(base(E.view(restored,p),p)),true);
});
test('hidden while rolling, after asking to roll at this seq, during placement or hand-over',()=>{
  const s=cities(),p=s.current,v=E.view(s,p);
  assert.equal(RP.shouldShow({...base(v,p),rolling:true}),false);
  assert.equal(RP.shouldShow({...base(v,p),rollAsked:v.seq}),false);
  assert.equal(RP.shouldShow({...base(v,p),rollAsked:v.seq-1}),true,'an old request does not hide it');
  assert.equal(RP.shouldShow({...base(v,p),build:'road'}),false);
  assert.equal(RP.shouldShow({...base(v,p),passOpen:true}),false);
});
test('hidden once rolled, while pending or trading, and with no view',()=>{
  const s=cities(),p=s.current;
  assert.equal(RP.shouldShow(base({...E.view(s,p),pending:{type:'robber'}},p)),false);
  assert.equal(RP.shouldShow(base({...E.view(s,p),trade:{id:1}},p)),false);
  s.rolled=true;
  assert.equal(RP.shouldShow(base(E.view(s,p),p)),false);
  assert.equal(RP.shouldShow(base(null,p)),false);
});
test('the watchdog outlasts the longest dice animation',()=>{
  // dice 900+2*130 ms, gate banner 2600 ms, barbarian battle 2100 ms (public/dice.js)
  assert.ok(RP.ROLL_WATCHDOG_MS>1160+2600+2100);
  const client=fs.readFileSync(path.join(__dirname,'../public/client.js'),'utf8');
  assert.match(client,new RegExp('ROLL_WATCHDOG_MS\\|\\|'+RP.ROLL_WATCHDOG_MS+'\\b'),'client.js fallback matches');
});
test('the early diagnostic covers every script and all assets use one release',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
  const check=html.slice(0,html.indexOf('<script src='));
  const version=check.match(/const build='([^']+)'/)[1];
  const assets=[...html.matchAll(/(?:src|href)="(\w+\.(?:js|css))([^"]*)"/g)];
  assert.ok(assets.length>0);
  for(const [,file,query] of assets){
    assert.equal(query,'?v='+version,file);
    if(file.endsWith('.js')) assert.ok(check.includes("'"+file+"'"),file);
  }
  assert.ok(html.indexOf('src="rollPrompt.js')<html.indexOf('src="client.js'));
});
test('tapping the dim backdrop hands this roll to the dock; the next turn shows it again',()=>{
  const s=cities(),p=s.current,v=E.view(s,p);
  assert.equal(RP.shouldShow({...base(v,p),dismissed:v.seq}),false);
  assert.equal(RP.shouldShow({...base(v,p),dismissed:v.seq-1}),true,'an old dismissal does not hide it');
  assert.equal(RP.shouldShow({...base(v,p),dismissed:null}),true);
});
test('the prompt dims the whole table and the backdrop dismisses to the dock',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../public/table.css'),'utf8');
  const rule=css.match(/#rollPrompt\{([^}]*)\}/)[1];
  assert.match(rule,/inset:0/);
  assert.match(rule,/background:#[0-9a-f]{8}/);
  assert.doesNotMatch(rule,/pointer-events:none/,'the backdrop catches taps instead of passing them to the board');
  const client=fs.readFileSync(path.join(__dirname,'../public/client.js'),'utf8');
  assert.match(client,/dismissed:rollDismissed/);
});
