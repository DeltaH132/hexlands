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
  assert.match(note.innerHTML,/You drew Alchemy/);
  gates.dismiss();
  assert.equal(note,null);
  assert.equal(gates.freshFor(0).length,1);
  assert.equal(gates.freshFor(1).length,0);
  gates.reset();
  assert.equal(gates.freshFor(0).length,0);
});
