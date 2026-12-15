const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');
function play(s,a,p=E.actor(s)) {
  const result=E.act(s,p,a);
  assert.ok(result.ok,result.error);
}
function game() {
  const s=E.createGame(['Red','Blue'],{mode:'cities'});
  for(let i=0;i<4;i++) {
    play(s,{type:'setupSettlement',v:E.legalSettlements(s,E.actor(s),true)[0]});
    play(s,{type:'setupRoad',e:E.legalRoads(s,E.actor(s))[0]});
  }
  s.rolled=true;
  return s;
}
function swapModule() {
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/swap.js'),'utf8'),{window,matchMedia:()=>({matches:true})});
  return window.SwapAnim;
}
const plain=x=>JSON.parse(JSON.stringify(x));
const pick=(s,p,label)=>E.view(s,p).ck.choices.filter(c=>c.label===label);

test('Invention logs a self-explaining swap that every seat can animate',()=>{
  const s=game(),p=s.current;
  s.players[p].dev.push('Invention');
  const before=E.view(s,1-p);
  const first=pick(s,p,'Pick first number')[0];
  play(s,{type:'cities',seq:s.seq,id:first.id},p);
  const A=Swap.pickState(E.view(s,p),p);
  assert.deepEqual(plain(A),{first:first.target},'the chooser can see which number they picked first');
  assert.equal(Swap.pickState(E.view(s,1-p),1-p),null);
  const second=pick(s,p,'Swap numbers')[0];
  const nums=[s.board.hexes[first.target].num,s.board.hexes[second.target].num];
  play(s,{type:'cities',seq:s.seq,id:second.id},p);
  assert.equal(s.board.hexes[first.target].num,nums[1]);
  const after=E.view(s,1-p);
  const entry=after.events.findLast(e=>e.play?.tokenSwap);
  assert.deepEqual(entry.play.tokenSwap,{p,hexes:[first.target,second.target],nums});
  assert.equal(after.events.filter(e=>e.seq===after.seq).length,1,'one log line for the swap');
  assert.match(entry.msg,new RegExp(`· Invention · Swapped ${nums[0]} \\(\\w+\\) and ${nums[1]} \\(\\w+\\) · (\\w+ now produces|the two \\w+ tiles now produce) on ${nums[1]}`));
  const seen=Swap.detect(before,after);
  assert.deepEqual(plain(seen),entry.play.tokenSwap);
  const info=Swap.explain(after,seen);
  assert.match(info.line,/^Red swapped|^Blue swapped/);
  assert.ok(info.meaning);
});

test('detection falls back to the board when an older server sends no tag',()=>{
  const s=game();
  const prev=E.view(s,0);
  const next=JSON.parse(JSON.stringify(prev));
  next.seq++;
  const H=next.board.hexes,[i,j]=[H.findIndex(h=>h.num===3),H.findIndex(h=>h.num===11)].sort((x,y)=>x-y);
  [H[i].num,H[j].num]=[H[j].num,H[i].num];
  assert.deepEqual(plain(Swap.detect(prev,next)),{p:next.current,hexes:[i,j],nums:[prev.board.hexes[i].num,prev.board.hexes[j].num]});
  assert.equal(Swap.detect(next,prev),null,'an older view never animates');
  assert.equal(Swap.detect(null,next),null);
});

test('production odds count settlements once and cities twice',()=>{
  const view={players:[{name:'A'},{name:'B'}],board:{hexes:[{res:'wood',num:10,verts:[1,2]},{res:'wheat',num:4,verts:[3]}]},
    buildings:{1:{owner:0,type:'city'},3:{owner:1,type:'settlement'}}};
  // Wood 10 -> 4 (3 pips both): no change. Make it 11 -> 5.
  view.board.hexes[0].num=5; view.board.hexes[1].num=11;
  assert.deepEqual(plain(Swap.effect(view,{p:0,hexes:[0,1],nums:[11,5]})),[4,-2]);
  assert.match(Swap.explain(view,{p:0,hexes:[0,1],nums:[11,5]}).meaning,/A \+4 pips · B −2 pips/);
});
const Swap=swapModule();
