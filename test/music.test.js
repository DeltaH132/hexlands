const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const script=fs.readFileSync(require.resolve('../public/music.js'),'utf8');

function mixer(localStorage){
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
  vm.runInNewContext(script,{document,window,localStorage});
  const context={createGain:()=>({context,connect(){},gain:{setTargetAtTime(v){this.value=v}}})};
  return {rows,gain:(name,scale)=>window.GameAudio.route(context,name,scale).gain};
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
