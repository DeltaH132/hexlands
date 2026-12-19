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
test('the sheet clears the highest card, the hand badge and a castle strip right above the fan',()=>{
  assert.equal(CP.anchorTop([640,612,655],null,800),612,'the highest card or badge wins');
  assert.equal(CP.anchorTop([640],{top:560,bottom:630},800),560,'strip over the fan raises it');
  assert.equal(CP.anchorTop([640],{top:100,bottom:300},800),640,'a strip far above (desktop panel) is ignored');
  assert.equal(CP.anchorTop([],null,790),790,'no hand: sit above the dock');
  assert.equal(CP.dockBottom(560,844,10),294);
});
test('the client measures the real card positions, not the #hand box',()=>{
  const client=fs.readFileSync(path.join(__dirname,'../public/client.js'),'utf8');
  assert.match(client,/querySelectorAll\('\.card'\)/);
  assert.match(client,/CardPick\.anchorTop\(/);
  assert.doesNotMatch(client,/dockBottom\(ref\.getBoundingClientRect\(\)\.top/);
});
test('gold offers only basic resources to the active picker and follows remaining supply',()=>{
  const p=0,view=E.view(E.createGame(['Red','Blue'],{mode:'sea',map:'chase'}),p);
  const other=1-p;
  view.pending={type:'gold',player:p};
  view.sea.gold[p]=2;
  view.sea.gold[other]=1;
  view.bank.wood=0;
  assert.equal(CP.goldPick(view,other,E.RES),null);
  const pick=CP.goldPick(view,p,E.RES);
  assert.equal(pick.head,'Gold · choose 2 resources');
  assert.equal(CP.isCardPick(pick.choices),true);
  assert.deepEqual(pick.choices.map(c=>c.label),E.RES);
  assert.deepEqual(pick.choices.filter(c=>c.disabled).map(c=>c.label),['wood']);
  view.sea.gold[p]--;
  assert.equal(CP.goldPick(view,p,E.RES).head,'Gold · choose 1 resource');
  view.pending=null;
  assert.equal(CP.goldPick(view,p,E.RES),null);
});

test('progress picks use the play face and only confirm through a separate order button',()=>{
  const face=require('../public/cardFace');
  for(const [group,action] of [['hand','Return'],['event','Return'],['event','Take']]){
    for(const card of face.CARDS.filter(c=>c.kind==='progress'&&!c.points)){
      const label=group==='hand'?'Return '+card.key:card.key;
      const html=CP.progressOption(face,{label,id:7},action,group);
      assert.ok(html.includes(face.html(card.key,{size:'row'})));
      assert.ok(html.includes(card.track));
      assert.ok(html.includes(face.describe(card.key)));
      assert.ok(html.includes('aria-labelledby="'+group+'-progress-7-face"'));
      assert.equal(html.match(/data-order/g).length,1);
      assert.ok(html.includes('data-order="7">'+action+' '+card.name));
    }
  }
  assert.equal(CP.progressOption(face,{label:"Don't steal",id:8},'Take','event'),'');
});
