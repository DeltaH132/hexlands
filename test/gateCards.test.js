const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('passing the device removes private gate results and leaving clears new-card markers',()=>{
  let note;
  const document={
    getElementById:()=>note,
    createElement:()=>({setAttribute(){},querySelector:()=>({}),remove(){note=null;}}),
  };
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/gates.js'),'utf8'),
    {window,document,matchMedia:()=>({matches:true}),setTimeout,clearTimeout});
  const gates=window.GateCards;
  const view={seq:1,me:0,players:[{name:'Red'}],events:[
    {seq:1,gate:{track:'Science',red:1,min:1,results:[{p:0,level:1}]}},
    {seq:1,drew:{p:0,track:'Science',name:'Alchemy'}},
  ]};
  gates.play(view,{game:{append(el){note=el;}}});
  assert.match(note.innerHTML,/got Alchemy/);
  gates.dismiss();
  assert.equal(note,null);
  assert.equal(gates.freshFor(0).length,1);
  assert.equal(gates.freshFor(1).length,0);
  gates.reset();
  assert.equal(gates.freshFor(0).length,0);
});

test('gate explanation and history line use the rules module and the per-player outcome',()=>{
  const window={createCities:require('../public/cities.js')};
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/gates.js'),'utf8'),
    {window,document:{},matchMedia:()=>({matches:true}),setTimeout,clearTimeout});
  const gates=window.GateCards, R=window.createCities.rules;
  // Level n covers red 1 to drawUpTo(n); the needed level is the lowest that covers the red die.
  for(let red=1;red<=6;red++) {
    const need=gates.needLevel(red);
    assert.ok(red<=R.drawUpTo(need));
    assert.ok(need===1 || red>R.drawUpTo(need-1));
  }
  assert.equal(gates.needLevel(6),5);
  const players=[{name:'Hatt'},{name:'HUSS HUSS HUSS'},{name:'Mo'}];
  const none={track:'Trade',red:6,min:5,results:[{p:0,level:1},{p:1,level:1},{p:2,level:0}]};
  assert.equal(gates.explain(none,0),"Trade gate: red 6 needs Trade level 5 to draw a progress card. You're at 1.");
  assert.equal(gates.explain(none,undefined),'Trade gate: red 6 needs Trade level 5 to draw a progress card. Nobody draws this time.');
  assert.match(gates.logLine(none,players),/^Trade gate, red 6: Trade level 5 or higher draws a Trade progress card .*Nobody qualifies\. No card: Hatt \(level 1\), HUSS HUSS HUSS \(level 1\), Mo \(level 0\)\.$/);
  const some={track:'Science',red:3,min:2,results:[{p:0,level:2},{p:1,level:0},{p:2,level:4}]};
  assert.equal(gates.explain(some,0),"Science gate: red 3 needs Science level 2 to draw a progress card. You're at 2, so you draw one.");
  assert.match(gates.logLine(some,players),/Draws: Hatt \(level 2\), Mo \(level 4\)\. No card: HUSS HUSS HUSS \(level 0\)\.$/);
});

test('gate popup aligns the caret and clears the whole stack above Chat & dice',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/gates.js'),'utf8'),{window});
  const {placement}=window.GateCards;
  const anchor={left:44,width:33,top:688};
  const blocks=[
    {left:8,right:352,top:626,bottom:679}, // castle
    {left:12,right:345,top:520,bottom:615}, // hand
    {left:8,right:142,top:447,bottom:477}, // camera
    {left:16,right:344,top:355,bottom:510}, // pick sheet
    {left:10,right:177,top:10,bottom:92}, // players
  ];
  const p=placement(anchor,blocks,360,344,260);
  assert.equal(p.left,8);
  assert.equal(p.left+p.tail,60.5);
  assert.equal(p.bottom,340);
  assert.equal(p.bottom-p.height,97);
  assert.equal(placement(anchor,[{left:0,right:360,top:0,bottom:740}],360,344,260),null);
});

test('gate popup uses the closest fitting gap and ignores controls off to the side',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/gates.js'),'utf8'),{window});
  const {placement}=window.GateCards;
  const anchor={left:35,width:82,top:349};
  const blocks=[{left:660,right:838,top:200,bottom:337},{left:6,right:197,top:45,bottom:77}];
  const p=placement(anchor,blocks,844,300,200);
  assert.equal(p.bottom,334);
  assert.equal(p.height,200);
  assert.equal(p.left+p.tail,76);
});
