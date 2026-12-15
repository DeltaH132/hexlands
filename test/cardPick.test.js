const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../shared/engine');
const CP=require('../public/pick');

function aqueductView(){
  const s=E.createGame(['Hatt','Huss'],{mode:'cities',map:'horizon'});
  while(s.phase==='setup'){
    E.act(s,s.current,{type:'setupSettlement',v:E.legalSettlements(s,s.current,true)[0]});
    E.act(s,s.current,{type:'setupRoad',e:E.legalRoads(s,s.current)[0]});
  }
  const p=s.current;
  s.rolled=true;
  s.pending={type:'choice',player:p,title:'Aqueduct · take a resource',task:{kind:'Aqueduct · take a resource',p}};
  return {view:E.view(s,p),p};
}
test('the Aqueduct pick docks above the hand and says why it appeared',()=>{
  const {view}=aqueductView();
  assert.equal(CP.isCardPick(view.ck.choices),true);
  assert.deepEqual(view.ck.choices.map(c=>c.label),E.RES);
  const {head,note}=CP.heading(view.pending.title);
  assert.equal(head,'Aqueduct');
  assert.match(note,/Nothing from that roll/);
  assert.match(note,/1 free resource/);
});
test('board and progress-card choices keep the centred dialog',()=>{
  assert.equal(CP.isCardPick([{label:'Relocate'}]),false);
  assert.equal(CP.isCardPick([{label:'wood'},{label:'Pass'}]),false);
  assert.equal(CP.isCardPick([]),false);
  assert.equal(CP.isCardPick([{label:'paper'},{label:'coin'}]),true,'commodity picks dock too');
  assert.equal(CP.heading('Wedding · give a card').head,'Wedding · give a card');
});
test('the sheet sits just above the hand',()=>{
  assert.equal(CP.dockBottom(700,844),152);
  assert.equal(CP.dockBottom(0,844),8,'no hand: hug the bottom');
  assert.equal(CP.dockBottom(900,844),8);
});
test('the docked pick is loaded and wired, with no backdrop',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
  assert.match(html,/<script src="pick\.js\?v=/);
  assert.match(html,/<link rel="stylesheet" href="pick\.css\?v=/);
  assert.match(html,/id="eventNote"/);
  const client=fs.readFileSync(path.join(__dirname,'../public/client.js'),'utf8');
  assert.match(client,/CardPick\?\.isCardPick\(c\.choices\)/);
  assert.match(client,/dialog\.show\(\)/,'docked picks open non-modal');
  const css=fs.readFileSync(path.join(__dirname,'../public/pick.css'),'utf8');
  assert.match(css,/#modal\.dock\{[^}]*background:none/);
});
