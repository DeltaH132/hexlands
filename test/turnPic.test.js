const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const TP=require('../public/turnPic');

const PIC='data:image/jpeg;base64,/9j/AAAA';
function fakeEl(){
  const face={innerHTML:''},classes=new Set(),props={},anims=[];
  return {hidden:true,dataset:{},face,classes,props,anims,
    style:{setProperty:(k,v)=>props[k]=v},
    classList:{toggle:(c,on)=>on?classes.add(c):classes.delete(c)},
    querySelector:()=>face,animate:(k,o)=>anims.push(o)};
}
const view=(current,phase='main')=>({phase,current,players:[{name:'Hatt',color:'#d9473b'},{name:'élan',color:'#2f6fd6'},{name:'',color:'#e8a317'}]});

test('initials: first letter upper-cased, whole emoji, and ? for no name',()=>{
  assert.equal(TP.initial('élan'),'É');
  assert.equal(TP.initial('  bo'),'B');
  assert.equal(TP.initial('🦊 fox'),'🦊');
  assert.equal(TP.initial(''),'?');
});
test('shows the current player: their picture, or their initial on their colour',()=>{
  const el=fakeEl();
  TP.update(el,view(0),[PIC,''],false);
  assert.equal(el.hidden,false);
  assert.match(el.face.innerHTML,/<img src="data:image\/jpeg/);
  assert.equal(el.props['--tp'],'#d9473b');
  assert.equal(el.classes.has('initial'),false);
  TP.update(el,view(1),[PIC,''],false);
  assert.equal(el.face.innerHTML,'<b>É</b>');
  assert.equal(el.props['--tp'],'#2f6fd6');
  assert.equal(el.classes.has('initial'),true);
});
test('a picture that is not a small JPEG data URL is never put in the page',()=>{
  const el=fakeEl();
  TP.update(el,view(0),['javascript:alert(1)'],false);
  assert.equal(el.face.innerHTML,'<b>H</b>');
  const f=TP.face({name:'<x>',color:'red;background:url(x)'},'',0);
  assert.equal(f.html,'<b>&lt;</b>');
  assert.equal(f.color,'#287974');
});
test('animates only a change of turn, and never with reduced motion',()=>{
  const el=fakeEl();
  TP.update(el,view(0),[],false);
  assert.equal(el.anims.length,0,'first draw is still');
  TP.update(el,view(0),[PIC],false);
  assert.equal(el.anims.length,0,'a new picture for the same player is still');
  TP.update(el,view(1),[],false);
  assert.equal(el.anims.length,1);
  TP.update(el,view(2),[],true);
  assert.equal(el.anims.length,1);
});
test('hidden once the game is over or with no view',()=>{
  const el=fakeEl();
  TP.update(el,view(0),[],false);
  TP.update(el,view(0,'over'),[],false);
  assert.equal(el.hidden,true);
  TP.update(el,view(1),[],false);
  assert.equal(el.anims.length,0,'coming back after the end is not a swap');
  TP.update(el,null,[],false);
  assert.equal(el.hidden,true);
});
test('the page loads the picture, its styles and the box beside the status line',()=>{
  const html=fs.readFileSync(require.resolve('../public/index.html'),'utf8');
  assert.match(html,/<script src="turnPic\.js\?v=[^"]+"><\/script>\s*<script src="client\.js/);
  assert.match(html,/href="turn\.css\?v=/);
  assert.match(html,/<div class="turnRow"><div id="turnPic" hidden aria-hidden="true">[\s\S]*?id="status"/);
  assert.match(html,/'turnPic\.js'/);
  const css=fs.readFileSync(require.resolve('../public/turn.css'),'utf8');
  assert.match(css,/prefers-reduced-motion:reduce\)\{#turnPic:after\{animation:none/);
});
