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
