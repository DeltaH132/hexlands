const test=require('node:test');
const assert=require('node:assert/strict');
const N=require('../public/boardNav');

const grid=[];
for(let y=0;y<3;y++)for(let x=0;x<3;x++)grid.push({id:x+','+y,x:x*100,y:y*100});
const at=id=>grid.find(g=>g.id===id);

test('arrow keys move to the nearest item in that direction',()=>{
  assert.equal(N.nearest(at('1,1'),grid,'ArrowUp').id,'1,0');
  assert.equal(N.nearest(at('1,1'),grid,'ArrowDown').id,'1,2');
  assert.equal(N.nearest(at('1,1'),grid,'ArrowLeft').id,'0,1');
  assert.equal(N.nearest(at('1,1'),grid,'ArrowRight').id,'2,1');
  assert.equal(N.nearest(at('2,1'),grid,'ArrowRight'),null);
});

test('a diagonal neighbour is reachable when nothing lies straight ahead',()=>{
  const items=[{id:'a',x:0,y:0},{id:'b',x:80,y:-70},{id:'c',x:300,y:290}];
  assert.equal(N.nearest(items[0],items,'ArrowRight').id,'b');
  assert.equal(N.nearest(items[0],items,'ArrowDown').id,'c');
});

test('navigation follows screen positions, so it works for any camera rotation',()=>{
  // Rotate the board 90 degrees: what was to the right is now below.
  const rot=grid.map(g=>({id:g.id,x:-g.y,y:g.x}));
  const from=rot.find(g=>g.id==='1,1');
  assert.equal(N.nearest(from,rot,'ArrowDown').id,'2,1');
  assert.equal(N.nearest(from,rot,'ArrowLeft').id,'1,2');
});

test('the first item is the top-left one',()=>{
  assert.equal(N.first(grid).id,'0,0');
  assert.equal(N.first([]),null);
});

test('every item on a hex board is reachable with arrow keys',()=>{
  const E=require('../shared/engine');
  const v=E.view(E.createGame(['A','B'],{first:0}),0);
  const items=v.board.vertices.map((p,i)=>({id:i,x:p.x*50,y:p.y*50}));
  const seen=new Set([N.first(items).id]);
  const queue=[N.first(items)];
  while(queue.length){
    const cur=queue.shift();
    for(const k of Object.keys(N.DIRS)){
      const n=N.nearest(cur,items,k);
      if(n&&!seen.has(n.id)){seen.add(n.id);queue.push(n);}
    }
  }
  assert.equal(seen.size,items.length);
});
