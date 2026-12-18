const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');

function client(){
  const window={HexEngine:E};
  for(const file of ['symbols','moves']){
    vm.runInNewContext(fs.readFileSync(require.resolve('../public/'+file+'.js'),'utf8'),{window});
  }
  return window;
}

test('each seat has a unique badge and pattern independent of chosen colour',()=>{
  const {SeatSymbols:s}=client();
  const players=E.COLORS.slice().reverse().map(color=>({color}));
  assert.equal(s.label(players,0).trim(),'Green (triangle)');
  for(const key of [i=>s.prefix(i),i=>s.dash(i).join(),i=>s.mark(i,0,0,.12)]){
    assert.equal(new Set(players.map((_,i)=>key(i))).size,players.length);
  }
});

test('board descriptions and visible pieces respect the symbol preference',()=>{
  const {SeatSymbols:s,LegalMoves:m}=client();
  const v=E.view(E.createGame(['Robin','Brook']),0);
  v.buildings[0]={owner:1,type:'settlement'};
  v.roads[0]=0;
  assert.match(m.describe(v,0).lines.join(' '),/Blue \(ring\)/);
  assert.match(m.vertexLabel(v,0),/Blue \(ring\)/);
  assert.match(m.edgeLabel(v,0),/Red \(triangle\)/);
  s.enabled=false;
  assert.doesNotMatch(m.vertexLabel(v,0),/ring/);
  assert.equal(s.prefix(1)+s.mark(1,0,0,.12)+s.dash(1).join(),'');
});
