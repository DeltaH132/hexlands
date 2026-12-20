const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');

test('minimap labels producing tiles and keeps the robber above its number',()=>{
  const client=fs.readFileSync(require.resolve('../public/client.js'),'utf8');
  const render=client.slice(client.indexOf('let mapped,mapSeq'),client.indexOf('const compactBoard'));
  for(const options of [{mode:'classic'},{mode:'cities',map:'horizon'},{mode:'sea',map:'chase'}]){
    const V=E.view(E.createGame(['A','B','C'],options),0);
    const hexes=V.board.hexes;
    V.robber=hexes.findIndex(h=>h.num>=10);
    const mapArt={setAttribute(){}};
    vm.runInNewContext(render+'\ndrawMap()',{V,mapArt,mini:{},phone:false,TILE:{},hexPoints:()=>''});
    const labels=[...mapArt.innerHTML.matchAll(/<text ([^>]+)>(\d+)<\/text>/g)];
    assert.deepEqual(labels.map(m=>Number(m[2])),hexes.filter(h=>h.num).map(h=>h.num));
    for(const [,attrs,n] of labels)assert.equal(attrs.includes('#c0392b'),n==='6'||n==='8');
    const h=hexes[V.robber];
    assert.ok(mapArt.innerHTML.includes(`>${h.num}</text><g transform="translate(0 -`));
  }
});

test('2D roads share an outline beneath uninterrupted branches on both maps',()=>{
  const client=fs.readFileSync(require.resolve('../public/client.js'),'utf8');
  const render=client.slice(client.indexOf('function roadArt('),client.indexOf('function drawMap('));
  const board={
    vertices:[{x:0,y:0,edges:[0,1,2]},{x:1,y:0,edges:[0]},
      {x:-.5,y:.866,edges:[1]},{x:-.5,y:-.866,edges:[2]}],
    edges:[{v:[0,1]},{v:[0,2]},{v:[0,3]}]
  };
  const V={board,roads:[0,0,0],players:[{color:'red'},{color:'blue'}],buildings:{}};
  const symbols={mark:()=>'',enabled:true,dash:()=>[2,3]};
  const draw=vm.runInNewContext(render+'\nroadArt',{V,symbols,window:{ShipArt:{heading:()=>0}}});
  for(const small of [false,true]){
    V.roads[2]=0;
    const art=draw(small);
    assert.doesNotMatch(art,/<circle/);
    assert.match(art,/d="M0 0L1 0M0 0L-0.5 0.866M0 0L-0.5 -0.866"/);
    assert.equal((art.match(/stroke="red" stroke-linecap="round"/g)||[]).length,3);
    if(!small)assert.equal((art.match(/class="roadPattern"/g)||[]).length,3);
    V.roads[2]=1;
    const mixed=draw(small);
    assert.match(mixed,/M0 0L1 0M0 0L-0.5 0.866M-/);
    assert.match(mixed,/stroke="blue"/);
  }
});
